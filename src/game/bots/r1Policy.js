import {
    r1Neighbors, isBeach, r1MoveTargets, r1CardPlayable, r1CardTargets,
    r1CardPlayerTargets, r1PlayerCard, r1DropPlayerTargets, r1MaxAttackDice,
    r1Occupants, HEX_CAPACITY, MAX_ENERGY,
} from '../r1/SurfKingR1'
import { chooseR1DraftAction } from './r1DraftPolicy'
import { getDropInAdvantage } from '../r1/r1DropInOdds'
import { isBot, selectBotCommand, projectBotTerrain, worthPlayingCard } from './controllers'

const command = (move, args, score) => ({ move, args, score })
const terrainRisk = { Shark: 2, Stone: 1, Storm: 1 }
const cardDamage = { 'Big wave': 2, Sunburn: 1, Tsunami: 3 }

// A per-decision cache respects the current edition's active graph.
function distances(G) {
    const cache = new Map()
    return cell => {
        if (cache.has(cell)) return cache.get(cell)
        const queue = [[cell, 0]], seen = new Set([cell])
        for (let i = 0; i < queue.length; i++) {
            const [at, d] = queue[i]
            if (isBeach(at)) { cache.set(cell, d); return d }
            for (const to of r1Neighbors(at, G)) if (!seen.has(to)) {
                seen.add(to)
                queue.push([to, d + 1])
            }
        }
        return 100
    }
}

// Scores are heuristic preferences, not additional game rules.
export function chooseR1BotAction(G, ctx, level) {
    if (!isBot(level) || G.winner != null || ctx.gameover) return null
    const p = G.players[ctx.currentPlayer]
    if (!p) return null
    if (G.currentMove === 'draft') return chooseR1DraftAction(G, ctx, level)
    const dist = distances(G), phase = G.currentMove
    const neighbors = from => r1Neighbors(from, G)
    const opponents = Object.values(G.players).filter(q => q.position !== p.position && q.energy > 0)
    const advanced = level !== 'easy'
    const hard = level === 'hard'
    const lead = q => Math.max(0, dist(p.cellPosition) - dist(q.cellPosition))
    const threat = q => (dist(q.cellPosition) <= 2 ? 2.5 : 0) + lead(q) * .6
    const duelValue = (energy, q, dice) => {
        const odds = getDropInAdvantage(energy, q.energy, dice)
        if (!odds) return -Infinity
        let own = 0, damage = 0, knock = 0
        for (const [key, n] of odds.transitions) {
            const [a, d] = key.split(':').map(Number)
            own += a * n / odds.total; damage += d * n / odds.total
            if (d >= q.energy) knock += n / odds.total
        }
        const gain = damage * (hard ? 1.6 + threat(q) * .25 : 1.5) + knock * (G.format === 'Dominion' ? 5 : 3)
        const risk = own * (energy <= 2 ? 4.5 : hard ? 2.8 : 1.8) + (dist(p.cellPosition) <= 2 ? .8 : 0)
        return gain - risk + (odds.position - .5) * (hard ? 4 : 2) - .55
    }
    const canFinishNextStep = to => {
        const terrain = G.cells[to]?.obstacle?.Name
        if (terrain === 'Cyclone' || (terrainRisk[terrain] || 0) >= p.energy) return false
        const next = { ...G, currentMove: 'current_second', players: {
            ...G.players, [ctx.currentPlayer]: { ...p, cellPosition: to }
        } }
        return r1MoveTargets(next, ctx).some(isBeach)
    }
    const landing = (to, safe = false, board = G) => {
        if (isBeach(to)) return 1000
        if (hard && phase === 'current_first' && !safe && canFinishNextStep(to)) return 950
        const terrain = safe ? null : board.cells[to]?.obstacle?.Name
        const gain = p.activeCard.some(card => card.Name === 'Coconut') ? Math.min(1, MAX_ENERGY - p.energy) : 0
        const loss = terrainRisk[terrain] || 0
        let value = (hard ? 5.5 : 4) * (dist(p.cellPosition) - dist(to))
        if (terrain === 'Island') value += Math.min(2, MAX_ENERGY - p.energy) * 1.8
        value += gain * (advanced ? 1.8 : 1.2)
        if (!advanced) return value - loss * .6
        value -= loss * 2.5 + (loss >= p.energy + gain ? 14 : 0)
        if (terrain === 'Cyclone') value -= 3
        if (hard) {
            const exits = neighbors(to).filter(id => id === p.cellPosition || r1Occupants(G, id).length < HEX_CAPACITY)
            value += .6 * Math.max(-4, ...exits.map(id => (isBeach(id) ? 8 : 4 * (dist(to) - dist(id))) -
                (terrainRisk[board.cells[id]?.obstacle?.Name] || 0) * 3))
            value -= opponents.filter(q => q.energy > p.energy && neighbors(to).includes(q.cellPosition)).length * .75
        }
        return value
    }
    if (phase === 'recover') {
        const index = p.cards.findIndex((_, i) => r1CardPlayable(G, ctx, i))
        return index >= 0 ? { move: 'useCard', args: [index] } : { move: 'recover', args: [] }
    }
    if (phase === 'swap_choice') {
        const q = G.players[G.pendingSwap?.targetPlayerId]
        return { move: 'resolveSwap', args: [Boolean(q && landing(q.cellPosition) > 0)] }
    }
    const targets = r1MoveTargets(phase === 'use_card' ? { ...G, currentMove: 'maneuver' } : G, ctx)
    const options = targets.map(to => command(phase === 'use_card' ? 'quickManeuver' : 'maneuver', [to], landing(to)))
    if (!targets.length && ['use_card', 'maneuver', 'swap_card', 'swap_attack'].includes(phase)) options.push(command('pass', [], -5))
    const baseline = Math.max(-5, ...options.map(a => a.score))
    const finish = options.find(a => a.score === 1000)
    if (finish) return { move: finish.move, args: finish.args }
    if (['use_card', 'swap_card'].includes(phase)) {
        const base = phase === 'swap_card' ? 0 : baseline
        const offer = (args, score) => {
            if (worthPlayingCard(score, base)) options.push(command('useCard', args, score))
        }
        const nearbyThreat = opponents.some(q => neighbors(p.cellPosition).includes(q.cellPosition) ||
            neighbors(p.cellPosition).some(id => neighbors(id).includes(q.cellPosition)))
        // Forecast the actual next policy choice, including difficulty variation and combat.
        // No hidden information, RNG, or simulated engine mutation is involved.
        const islandScore = to => {
            if (!targets.includes(to) || dist(to) >= dist(p.cellPosition) || p.energy >= MAX_ENERGY) return -Infinity
            const projected = projectBotTerrain(G, to, 'Island', 'maneuver')
            const next = chooseR1BotAction(projected, ctx, level)
            if (next?.move !== 'maneuver' || next.args[0] !== to) return -Infinity
            const rivalBenefit = opponents.filter(q => neighbors(q.cellPosition).includes(to) && q.energy < MAX_ENERGY).length
            return landing(to, false, projected) - .5 - rivalBenefit * .4
        }
        // Only spend Surf Current on a useful, predictable two-step route.
        // Random Cyclone exits and damaging entries are deliberately not forecast here.
        const currentBonus = () => {
            const firstBoard = { ...G, currentMove: 'current_first' }
            const first = chooseR1BotAction(firstBoard, ctx, level)
            const to = first?.args[0]
            if (first?.move !== 'maneuver' || !targets.includes(to)) return -Infinity
            const firstTerrain = G.cells[to]?.obstacle?.Name
            if (firstTerrain && firstTerrain !== 'Island') return -Infinity
            const energy = Math.min(MAX_ENERGY, p.energy + (firstTerrain === 'Island' ? 2 : 0))
            const secondBoard = { ...G, currentMove: 'current_second', moved: true,
                players: { ...G.players, [ctx.currentPlayer]: { ...p, cellPosition: to, energy } } }
            const second = chooseR1BotAction(secondBoard, ctx, level)
            const end = second?.args[0]
            if (second?.move !== 'maneuver') return -Infinity
            if (isBeach(end)) return 900
            const secondTerrain = G.cells[end]?.obstacle?.Name
            if (secondTerrain && secondTerrain !== 'Island') return -Infinity
            return dist(p.cellPosition) - dist(end) >= 2 ? (hard ? 3.5 : 3) : -Infinity
        }
        p.cards.forEach((card, i) => {
            if (!r1CardPlayable(G, ctx, i)) return
            const name = card.Name
            if (r1PlayerCard(name)) {
                for (const id of r1CardPlayerTargets(G, ctx, i)) {
                    const q = G.players[id]
                    const score = name === 'Change' ? landing(q.cellPosition) - .5 :
                        base + Math.min(cardDamage[name] || 0, q.energy - 1) * (advanced ? 1.4 : 1.1) +
                        (hard ? threat(q) * .65 + (r1DropPlayerTargets(G, ctx).includes(id) && q.energy - Math.min(cardDamage[name] || 0, q.energy - 1) === 1 ? 2 : 0) : 0) - .5
                    offer([i, q.cellPosition, id], score)
                }
            } else {
                const cells = r1CardTargets(G, ctx, i)
                for (const to of cells) {
                    const pressure = opponents.filter(q => neighbors(q.cellPosition).includes(to) && dist(to) < dist(q.cellPosition)).length
                    const score = name === 'Jumping' ? landing(to, true) - .5 :
                        name === 'Island' ? islandScore(to) :
                        // Do not obstruct any currently legal own landing to harass a rival.
                        targets.includes(to) ? -Infinity : base + pressure * (hard ? 2 : 1) - .5
                    offer([i, to], score)
                }
                if (!cells.length) {
                    const extraEnergy = Math.min(2, MAX_ENERGY - p.energy)
                    const bestCombo = hard && name === 'Energy x2' ? Math.max(0, ...r1DropPlayerTargets(G, ctx).map(id => {
                        const q = G.players[id], energy = p.energy + extraEnergy
                        return duelValue(energy, q, r1MaxAttackDice(energy)) -
                            Math.max(0, duelValue(p.energy, q, r1MaxAttackDice(p.energy)))
                    })) : 0
                    const best = targets.map(to => ({ to, score: landing(to) })).sort((a, b) => b.score - a.score)[0]
                    const viableSwap = r1DropPlayerTargets(G, ctx).some(id => {
                        const q = G.players[id]
                        return q.energy <= 2 && landing(q.cellPosition) > 0 && duelValue(p.energy, q, r1MaxAttackDice(p.energy)) > 0
                    })
                    const coconutBonus = p.energy >= MAX_ENERGY || (!best && !viableSwap) ? -10 :
                        1 + (best && G.cells[best.to]?.obstacle?.Name === 'Cyclone' ? 1 : 0) + (viableSwap ? 1 : 0) +
                        (best && (terrainRisk[G.cells[best.to]?.obstacle?.Name] || 0) === p.energy ? 3 : 0)
                    const bonus = name === 'Coconut' ? coconutBonus : name === 'Energy x2' ? extraEnergy * 2 - 1 + bestCombo * .6 :
                        name === 'Surf Current' ? currentBonus() : name === 'Amulet' ? (nearbyThreat ? (hard ? 2.5 : 1.1) : -1) :
                        name === 'Hang loose' ? ((G.boardSize && p.energy < MAX_ENERGY ? 1.5 : 0) + (nearbyThreat ? 1 : 0) - .5) : -10
                    offer([i], base + bonus)
                }
            }
        })
    }
    // Every legal target and dice count is reconsidered after every roll.
    // A no-damage roll changes the preference, not the legal action set.
    const last = G.dropResult
    const noProgress = last && last.attackerLoss === 0 && last.defenderLoss === 0
    for (const id of r1DropPlayerTargets(G, ctx)) {
        const q = G.players[id]
        for (let dice = 1; dice <= r1MaxAttackDice(p.energy); dice++) {
            const bonus = duelValue(p.energy, q, dice)
            // Avoid spending an entire turn on a stalemate; prefer a different target
            // or a card/movement when the previous roll did not change the situation.
            const hesitation = noProgress ? (last.defenderId === id ? 20 : 12) : 0
            options.push(command('dropIn', [q.cellPosition, dice, id], baseline + bonus - hesitation))
        }
    }
    return selectBotCommand(options, G, p, level)
}
