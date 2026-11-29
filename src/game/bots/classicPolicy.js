import { canManeuver, canClassicDropIn, classicCardOptions, MAX_ENERGY } from '../SurfKingGame'
import { isBot, selectBotCommand, projectBotTerrain, worthPlayingCard } from './controllers'

const damage = { Shark: 2, Storm: 1, Cyclone: 1 }
const gain = { Energy: 1, 'Energy x2': 2, 'Energy x3': 3, Coconut: MAX_ENERGY }
const progress = id => id >= 49 ? 100 : id / 7
const has = (p, name) => p.activeCard.some(c => c.Name === name)

export function chooseClassicBotAction(G, ctx, level) {
    if (!isBot(level) || ctx.gameover) return null
    const p = G.players[ctx.currentPlayer]
    if (!p || Object.values(G.players).some(q => q.cellPosition >= 49)) return null
    const hard = level === 'hard', easy = level === 'easy'
    const rivals = Object.values(G.players).filter(q => q.position !== p.position)
    const from = p.cellPosition
    const options = []
    const add = (move, args, score) => options.push({ move, args, score })
    const land = (to, energy = p.energy, water = has(p, 'Bottled water'), board = G) => {
        if (to >= 49) return 1000
        const terrain = board.cells[to].obstacle?.Name
        const cost = (board.cells[to].player || water ? 0 : 1) + (damage[terrain] || 0) - (terrain === 'Island' ? 2 : 0)
        const remaining = Math.min(MAX_ENERGY, energy - cost)
        return (hard ? 7 : 5) * (progress(to) - progress(from)) - (easy ? .7 : 1.5) * (energy - remaining) -
            (!easy && remaining <= 0 ? 8 : 0) + (hard ? .4 * rivals.filter(q => q.cellPosition < to).length : 0)
    }
    if (G.currentMove === 'maneuver') {
        for (const c of G.cells) if (canManeuver(G, ctx, from, c.position)) add('maneuver', [from, c.position], land(c.position))
        const win = options.find(a => a.score === 1000)
        if (win) return { move: win.move, args: win.args }
        if (ctx.phase !== 'phaseA') add('pass', [], p.energy < MAX_ENERGY && !p.blocked && !p.moved ? 1.6 : -2)
    } else if (G.currentMove === 'drop_in') {
        add('pass', [], 0)
        for (const q of rivals) if (canClassicDropIn(G, ctx, q.cellPosition)) {
            const advantage = p.energy - q.energy
            const score = advantage * (easy ? .5 : 1.7) + (progress(q.cellPosition) - progress(from)) * .8 -
                (p.energy <= 2 ? 4 : 1.5) + (hard && q.cellPosition >= 42 ? 2 : 0)
            add('dropIn', [q.cellPosition], score)
        }
    } else if (G.currentMove === 'use_card') {
        add('pass', [], 0)
        const movementBoard = { ...G, currentMove: 'maneuver' }
        const legalLandings = G.cells.filter(c => canManeuver(movementBoard, ctx, from, c.position))
        const baseline = Math.max(-2, ...legalLandings.map(c => land(c.position)))
        const islandScore = (to, index) => {
            if (to <= from || !legalLandings.some(c => c.position === to)) return -Infinity
            const projected = projectBotTerrain(G, to, 'Island', 'drop_in')
            // Classic can allow a second card before Drop In. Forecast that
            // choice without the spent card, and require a pass before moving.
            if (ctx.numMoves === 0) {
                const afterCard = { ...projected, currentMove: 'use_card', players: {
                    ...G.players, [ctx.currentPlayer]: { ...p, cards: p.cards.filter((_, i) => i !== index) }
                } }
                if (chooseClassicBotAction(afterCard, { ...ctx, numMoves: 1 }, level)?.move !== 'pass') return -Infinity
            }
            // Do not promise an Island landing across unpredictable combat.
            if (chooseClassicBotAction(projected, ctx, level)?.move !== 'pass') return -Infinity
            const next = chooseClassicBotAction({ ...projected, currentMove: 'maneuver' }, ctx, level)
            if (next?.move !== 'maneuver' || next.args[1] !== to) return -Infinity
            const rivalBenefit = rivals.filter(q => q.energy < MAX_ENERGY &&
                canManeuver({ ...projected, currentMove: 'maneuver' }, { ...ctx, currentPlayer: String(q.position) }, q.cellPosition, to)).length
            return land(to, p.energy, has(p, 'Bottled water'), projected) - baseline - .5 - rivalBenefit * .4
        }
        p.cards.forEach((card, i) => {
            const name = card.Name
            if (p.activeCard.some(c => c.Name === name && c.CellPosition === card.CellPosition)) return
            const option = classicCardOptions(G, ctx, i)
            if (!option.available) return
            for (const args of option.targeted ? option.cellIds.map(id => [id]) : [[]]) {
                const to = args[0]
                const q = G.players[G.cells[to]?.player?.position]
                if (q?.position === p.position && ['Change', 'Big wave', 'Sunburn'].includes(name)) continue
                let score = -5
                if (gain[name]) score = Math.min(gain[name], MAX_ENERGY - p.energy) * 2.3 - 1
                else if (name === 'Lifeguard float' || name === 'Swimming fin') score = name === 'Lifeguard float' ? 12 : 8
                else if (name === 'Bottled water') score = p.energy <= 2 && !has(p, name) ? 3 : .4
                else if (['Amulet', 'Hang loose'].includes(name)) score = rivals.some(q => q.energy >= p.energy && Math.abs(q.cellPosition - from) <= 7) ? 2.5 : -.5
                else if (name === 'Change' && q && q.position !== p.position) score = land(to) - .5
                else if (['Big wave', 'Sunburn'].includes(name) && q && q.position !== p.position && q.energy > 0) {
                    const loss = name === 'Big wave' ? 2 : 1
                    score = Math.min(loss, q.energy) * 1.3 + (q.energy <= loss ? 3 : 0) +
                        (hard ? Math.max(0, progress(to) - progress(from)) : 0)
                } else if (name === 'Jumping' && G.cells[to].obstacle?.Name !== 'Island') {
                    const projected = projectBotTerrain(G, to, null, 'maneuver')
                    if (canManeuver(projected, ctx, from, to)) score = land(to, p.energy, has(p, 'Bottled water'), projected) - baseline - .5
                }
                else if (name === 'Tsunami') {
                    // Classic's original seven-cell row geometry (not the R1 attack card).
                    const row = Array.from({ length: 7 }, (_, j) => to + Math.floor(j / 2) * 7 + (j % 2 ? 4 : 0))
                    score = (row.includes(from) ? -6 : 0) + rivals.filter(q => row.includes(q.cellPosition) && !has(q, 'Amulet')).reduce((sum, q) => sum + (q.cellPosition > from ? 2.5 : .8), 0) - 1
                } else if (card.Category === 'Obstacle' && to < 49) {
                    const ownLanding = legalLandings.some(c => c.position === to)
                    const pressure = rivals.filter(q => to > q.cellPosition &&
                        canManeuver(movementBoard, { ...ctx, currentPlayer: String(q.position) }, q.cellPosition, to)).length
                    score = name === 'Island' ? islandScore(to, i) : ownLanding ? -Infinity : pressure * (hard ? 2 : 1.2) - .6
                }
                if (worthPlayingCard(score, 0)) add('useCard', [i, args], score)
            }
        })
    }
    return selectBotCommand(options, G, p, level)
}
