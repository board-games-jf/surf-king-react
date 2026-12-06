import { captureCombat, resolvedCombat } from '../combatPresentation'
import { ADAPTIVE_BOARD_LAYOUTS, adaptiveStartingResources, adaptiveMatchInfo } from './matchSetup'
import { INVALID_MOVE } from 'boardgame.io/core'
import layout from '../../map/layout/board-layout.json'
import {
    CardCoconut,
    CardAmulet,
    CardChange,
    CardHangLoose,
    CardBigWave,
    CardCyclone,
    CardEnergyX2,
    CardIsland,
    CardJumping,
    CardLifeGuardFloat,
    CardShark,
    CardStone,
    CardStorm,
    CardSunburn,
    CardTsunami,
} from '../Cards'

export const R1 = 'R1'
export const MAX_ENERGY = 5
export const MAX_HAND = 5
export const HEX_CAPACITY = 2
export const CHANGE_RANGE = 2
export const DROP_IN_RANGE = 2
export const DROP_IN_MIN_ENERGY = 2
export const DROP_IN_MAX_DICE = 2
export const r1MaxAttackDice = (energy) => Math.max(0, Math.min(DROP_IN_MAX_DICE, energy - 1))
export const r1ConquestPhase = (phase) => ['swap_card', 'swap_attack'].includes(phase)
const dropInPhase = (G) => (G.moved ? r1ConquestPhase(G.currentMove) : ['use_card', 'maneuver'].includes(G.currentMove))
export const CardSurfCurrent = { Name: 'Surf Current', Category: 'Action' }
export const R1_INVENTORY = [
    [CardEnergyX2, 8],
    [CardLifeGuardFloat, 6],
    [CardBigWave, 7],
    [CardSunburn, 10],
    [CardTsunami, 3],
    [CardStone, 4],
    [CardStorm, 5],
    [CardCyclone, 3],
    [CardIsland, 3],
    [CardJumping, 4],
    [CardChange, 1],
    [CardHangLoose, 3],
    [CardAmulet, 4],
    [CardSurfCurrent, 3],
]
const ADJ = layout.cells.map((c) =>
    layout.cells
        .filter(
            (d) => d.id !== c.id && Math.abs(Math.hypot(c.x - d.x, c.z - d.z) - Math.sqrt(3) * layout.hexRadius) < 0.005
        )
        .map((d) => d.id)
)
const graphDistances = (adjacency) =>
    adjacency.map((_, start) => {
        const distances = Array(adjacency.length).fill(Infinity)
        const queue = [start]
        distances[start] = 0
        for (let i = 0; i < queue.length; i++) {
            adjacency[queue[i]].forEach((to) => {
                if (distances[to] !== Infinity) return
                distances[to] = distances[queue[i]] + 1
                queue.push(to)
            })
        }
        return distances
    })
const DIST = graphDistances(ADJ)
const adaptiveGraphs = Object.fromEntries(
    ADAPTIVE_BOARD_LAYOUTS.flatMap(({ size, legacySize, cut }) =>
        [legacySize, size].map((key) => {
            // New Dynamic games omit the penultimate row. Old boardSize keys
            // still resolve their original graph for saved games and history.
            const ids = layout.cells.filter(c => Math.abs(c.x) <= cut &&
                (key === legacySize || c.row !== 13)).map(c => c.id)
            const active = new Set(ids)
            const adjacency = ADJ.map((neighbors, id) => (active.has(id) ? neighbors.filter(to => active.has(to)) : []))
            return [key, { ids, adjacency, distances: graphDistances(adjacency) }]
        })
    )
)
const graphFor = (G) => adaptiveGraphs[G.boardSize] || { adjacency: ADJ, distances: DIST }
const distance = (G, from, to) => graphFor(G).distances[from][to]
export const isBeach = (id) => Number.isInteger(id) && id >= 49 && id <= 52
const choose = (ctx, values) => values[Math.floor(ctx.random.Number() * values.length)]
const actor = (G, ctx) => G.players[ctx.currentPlayer]
const shielded = (p) => p.activeCard.some((c) => c.Name === CardAmulet.Name)
const hangLoose = (p) => p.activeCard.some((c) => c.Name === CardHangLoose.Name)
export const r1Occupants = (G, id) => Object.values(G.players).filter((p) => p.cellPosition === id)
const freeNeighbors = (G, from) =>
    (graphFor(G).adjacency[from] || []).filter((to) => r1Occupants(G, to).length < HEX_CAPACITY)
export const r1PlayerCard = (name) => name === CardChange.Name || Boolean(R1_ATTACK_RANGE[name])
// Player positions are the only authoritative R1 occupancy representation.
const playerCells = (G, ids) => [...new Set(ids.map((id) => G.players[id].cellPosition))]
export const r1Neighbors = (from, G = {}) => (graphFor(G).adjacency[from] || []).slice()
const alive = (p) => p.energy > 0 && !isBeach(p.cellPosition)
const capEnergy = (p, value) => {
    p.energy = Math.min(MAX_ENERGY, value)
}
export const R1_PLACEMENT_RANGE = { Stone: 3, Storm: 2, Cyclone: 2, Island: 2 }
export const R1_ATTACK_RANGE = { 'Big wave': 2, Sunburn: 3, Tsunami: 1 }
export const R1_ADAPTIVE_ATTACK_RANGE = { 'Big wave': 3, Sunburn: 4, Tsunami: 1 }
export const r1AttackRange = (G, name) => (G.boardSize ? R1_ADAPTIVE_ATTACK_RANGE : R1_ATTACK_RANGE)[name]
export const r1PlacementRange = (G, name) => (G.boardSize && name === 'Cyclone' ? 3 : R1_PLACEMENT_RANGE[name])
const attackDamage = { 'Big wave': 2, Sunburn: 1, Tsunami: 3 }
const LEGACY_ADAPTIVE_COUNTS = [9, 8, 6, 6, 2, 4, 5, 4, 4, 3, 1, 4, 4, 4]
const LEGACY_ADAPTIVE_INVENTORY = R1_INVENTORY.map(([card], index) => [card, LEGACY_ADAPTIVE_COUNTS[index]])
const SCENARIO_C_COUNTS = [8, 8, 6, 7, 2, 4, 5, 4, 4, 3, 2, 4, 4, 4]
const SCENARIO_C_INVENTORY = [...R1_INVENTORY.map(([card], index) => [card, SCENARIO_C_COUNTS[index]]), [CardCoconut, 3]]
export const DYNAMIC_DECK_VERSION = 3
const ADAPTIVE_COUNTS = [6, 6, 5, 5, 2, 3, 4, 3, 3, 2, 2, 3, 3, 3]
export const R1_ADAPTIVE_INVENTORY = [...R1_INVENTORY.map(([card], index) => [card, ADAPTIVE_COUNTS[index]]), [CardCoconut, 2]]
// Saved matches retain their original inventory; only new matches use the playtest deck.
export const r1Inventory = (G) => !G.boardSize ? R1_INVENTORY :
    G.dynamicDeckVersion === DYNAMIC_DECK_VERSION ? R1_ADAPTIVE_INVENTORY :
    G.dynamicDeckVersion === 2 ? SCENARIO_C_INVENTORY : LEGACY_ADAPTIVE_INVENTORY
const placementNames = Object.keys(R1_PLACEMENT_RANGE)
const attackNames = Object.keys(R1_ATTACK_RANGE)
const validCell = (id) => Number.isInteger(id) && id >= 0 && id < ADJ.length

export function createR1Deck(adaptive = false) {
    let id = 0
    return (adaptive ? R1_ADAPTIVE_INVENTORY : R1_INVENTORY).flatMap(([card, count]) =>
        Array.from({ length: count }, () => ({ ...card, id: id++ }))
    )
}
function draw(G, ctx, p) {
    if (!G.deck.length && G.discardedCards.length) {
        G.deck = ctx.random.Shuffle(G.discardedCards)
        G.discardedCards = []
    }
    if (G.deck.length) receiveCard(G, ctx, p, G.deck.pop())
}
export function setupR1(ctx) {
    return setupMatch(ctx, false)
}
export function setupAdaptiveR1(ctx) {
    return setupMatch(ctx, true)
}
export function setupStrategicDraftR1(ctx) {
    return setupMatch(ctx, true, 'draft')
}
function setupMatch(ctx, adaptive, startingPositions = 'random') {
    const n = ctx.numPlayers
    const info = adaptiveMatchInfo(n)
    const size = info.hexes
    const shuffled = ctx.random.Shuffle([0, 1, 2, 3, 4, 5, 6])
    const candidates =
        n === 2
            ? [1, 2]
            : n === 3
            ? [1, 2, 5]
            : n === 4
            ? !adaptive || ctx.random.Number() < 0.5
                ? [1, 2, 4, 5]
                : [1, 2, 5, 6]
            : n === 5
            ? [1, 2, 4, 5, 6]
            : n === 6
            ? [0, 1, 2, 3, 4, 6]
            : [0, 1, 2, 3, 4, 5, 6]
    const starts = adaptive ? shuffled.filter((id) => candidates.includes(id)) : shuffled
    const order = ctx.random.Shuffle(Array.from({ length: ctx.numPlayers }, (_, id) => id))
    const G = {
        ruleset: R1,
        cells: layout.cells.map((c) => ({ position: c.id })),
        ...(adaptive
            ? {
                  boardSize: size,
                  dynamicDeckVersion: DYNAMIC_DECK_VERSION,
                  activeCellIds: adaptiveGraphs[size].ids.slice(),
                  format: info.format,
                  winnerReason: null,
              }
            : {}),
        players: {},
        deck: ctx.random.Shuffle(createR1Deck(adaptive)),
        discardedCards: [],
        turn: 1,
        order,
        nextPlayer: order[0],
        completedInRound: 0,
        currentMove: 'use_card',
        moved: false,
        redirected: false,
        pendingSwap: null,
        winner: null,
        finishers: [],
        message: 'Round 1: no attacks.',
        atkDices: [],
        defDices: [],
        dropResult: null,
        dropResultSequence: 0,
    }
    const sharks = !adaptive
        ? [28, 29, 30, 31]
        : n <= 3
        ? [22, 23]
        : n <= 5
        ? [29, 30]
        : n === 6
        ? [29, 30, 35, 38]
        : ctx.random.Number() < 0.5
        ? [29, 31, 35, 37]
        : [28, 30, 36, 38]
    for (const id of sharks) G.cells[id].obstacle = { ...CardShark }
    for (let i = 0; i < ctx.numPlayers; i++) {
        const p = { position: i, cellPosition: starts[i], energy: 2, cards: [], activeCard: [], fellOffTheBoard: -1 }
        G.players[i] = p
        draw(G, ctx, p)
        draw(G, ctx, p)
    }
    if (adaptive)
        for (let slot = 0; slot < n; slot++) {
            const p = G.players[order[slot]]
            const resources = adaptiveStartingResources(n, slot, startingPositions)
            p.energy = resources.energy
            while (p.cards.length < resources.cards) draw(G, ctx, p)
        }
    if (startingPositions === 'draft') {
        G.draft = { available: candidates.slice().sort((a, b) => a - b), remainingPlayers: order.slice().reverse() }
        for (const p of Object.values(G.players)) p.cellPosition = null
        G.nextPlayer = G.draft.remainingPlayers[0]
        G.currentMove = 'draft'
        G.message = 'Choose starting positions in reverse turn order.'
    }
    return G
}

// Only the current chooser can claim an available start; the first initiative slot receives the final cell.
export function chooseR1Start(G, ctx, id) {
    const draft = G.draft
    if (
        G.currentMove !== 'draft' ||
        !draft ||
        G.winner !== null ||
        String(draft.remainingPlayers[0]) !== String(ctx.currentPlayer) ||
        !Number.isInteger(id) ||
        !draft.available.includes(id)
    )
        return INVALID_MOVE
    const playerId = draft.remainingPlayers.shift()
    G.players[playerId].cellPosition = id
    draft.available = draft.available.filter((cell) => cell !== id)
    if (draft.remainingPlayers.length === 1) {
        G.players[draft.remainingPlayers[0]].cellPosition = draft.available[0]
        G.draft = null
        G.nextPlayer = G.order[0]
        G.currentMove = 'use_card'
        G.message = 'Round 1: no attacks.'
    } else G.nextPlayer = draft.remainingPlayers[0]
    ctx.events.endTurn()
}

export function beginR1Turn(G, ctx) {
    if (G.currentMove === 'draft') return
    const p = actor(G, ctx)
    if (G.turn > 1) draw(G, ctx, p)
    G.discardedCards.push(...p.activeCard)
    p.activeCard = []
    G.currentMove = p.energy === 0 ? 'recover' : 'use_card'
    G.pendingSwap = null
    G.moved = false
    G.redirected = false
    G.atkDices = []
    G.defDices = []
    G.dropResult = null
    G.message =
        G.turn === 1
            ? 'Round 1: no attacks.'
            : p.energy === 0
            ? 'Recover on your board.'
            : 'Play up to one card, attack while you have 2+ energy, then move.'
}
function spend(G, p, index, zone = 'discard') {
    const [card] = p.cards.splice(index, 1)
    if (zone === 'discard') G.discardedCards.push(card)
    return card
}
function receiveCard(G, ctx, p, card) {
    p.cards.push(card)
    if (p.cards.length > MAX_HAND) {
        spend(G, p, Math.floor(ctx.random.Number() * p.cards.length))
    }
}
function hurt(G, ctx, p, damage, attacker = null) {
    if (!alive(p)) return
    p.energy = Math.max(0, p.energy - damage)
    if (p.energy !== 0) return
    p.fellOffTheBoard = G.turn
    G.message = 'Player ' + (p.position + 1) + ' fell!'
    if (!p.cards.length) return
    const index = Math.floor(ctx.random.Number() * p.cards.length)
    const [card] = p.cards.splice(index, 1)
    if (attacker && attacker.position !== p.position) {
        receiveCard(G, ctx, attacker, card)
    } else G.discardedCards.push(card)
}
// Only the active surfer can carry Coconut; its effect is removed at turn end.
function gainCoconutEnergy(p) {
    if (p.activeCard.some(card => card.Name === CardCoconut.Name)) capEnergy(p, p.energy + 1)
}
function relocate(G, p, to) {
    if (p.cellPosition !== to) gainCoconutEnergy(p)
    p.cellPosition = to
}
function terrainDamage(G, ctx, p, amount, source) {
    const before = p.energy
    hurt(G, ctx, p, amount)
    const loss = before - p.energy
    if (loss > 0)
        G.terrainEnergyEvent = { id: (G.terrainEnergyEvent?.id || 0) + 1, playerId: p.position, amount: loss, source }
}
function arrive(G, ctx, p, from, to, visited = new Set()) {
    if (visited.size === 0) G.cycloneTravelEvents = []
    const tile = G.cells[to].obstacle
    switch (tile?.Name) {
        case CardShark.Name:
            terrainDamage(G, ctx, p, 2, 'Shark')
            break
        case CardStone.Name:
            G.discardedCards.push(tile)
            delete G.cells[to].obstacle
            terrainDamage(G, ctx, p, 1, 'Stone')
            break
        case CardStorm.Name:
            terrainDamage(G, ctx, p, 1, 'Storm')
            break
        case CardIsland.Name: {
            const before = p.energy
            capEnergy(p, p.energy + 2)
            G.terrainEnergyEvent = {
                id: (G.terrainEnergyEvent?.id || 0) + 1,
                playerId: p.position,
                amount: p.energy - before,
                source: 'Island',
                direction: 'gain',
            }
            // Island is persistent terrain; every ordinary entry restores energy.
            break
        }
        case CardCyclone.Name: {
            visited.add(to)
            const exits = freeNeighbors(G, to).filter((id) => id !== from && !visited.has(id))
            if (!exits.length) break
            const destination = choose(ctx, exits)
            G.redirected = true
            // Public visual cue only: the engine has already selected the authoritative exit.
            G.cycloneTravelEvent = {
                id: (G.cycloneTravelEvent?.id || 0) + 1,
                playerId: p.position,
                from: visited.size === 1 ? from : to,
                via: to,
                to: destination,
            }
            G.cycloneTravelEvents.push({ ...G.cycloneTravelEvent })
            relocate(G, p, destination)
            G.message = 'Cyclone redirected Player ' + (p.position + 1) + '.'
            arrive(G, ctx, p, to, destination, visited)
            break
        }
        default:
            break
    }
}
function finishDominion(G) {
    if (G.format !== 'Dominion' || G.winner !== null) return false
    const standing = Object.values(G.players).filter((p) => p.energy > 0)
    if (standing.length !== 1) return false
    G.winner = standing[0].position
    G.winnerReason = 'dominion'
    G.pendingSwap = null
    G.currentMove = 'finished'
    G.message = 'Player ' + (G.winner + 1) + ' is the last surfer standing!'
    return true
}
function expireCoconut(G, p) {
    G.discardedCards.push(...p.activeCard.filter(card => card.Name === CardCoconut.Name))
    p.activeCard = p.activeCard.filter(card => card.Name !== CardCoconut.Name)
}
function endR1Turn(G, ctx) {
    const p = actor(G, ctx)
    expireCoconut(G, p)
    G.completedInRound++
    if (isBeach(p.cellPosition)) {
        G.finishers.push(p.position)
        G.winner = p.position
        if (G.boardSize) G.winnerReason = 'beach'
        G.currentMove = 'finished'
        G.message = 'Player ' + (p.position + 1) + ' reached the beach first!'
        return
    }
    if (G.moved && p.energy === 0 && finishDominion(G)) return
    if (G.completedInRound === ctx.numPlayers) {
        G.turn++
        G.completedInRound = 0
    }
    G.nextPlayer = G.order[G.completedInRound]
    ctx.events.endTurn()
}
function continueAfterTactic(G, ctx, nextMove = 'maneuver') {
    const p = actor(G, ctx)
    const mustEnd = p.energy === 0 || isBeach(p.cellPosition)
    if (mustEnd) endR1Turn(G, ctx)
    else G.currentMove = nextMove
}
// Conquest keeps the original one-card allowance but never restores movement.
// Preserve automatic turn completion if no legal action remains after a swap/card.
function continueAfterConquest(G, ctx, cardUnused) {
    const p = actor(G, ctx)
    if (alive(p)) {
        G.currentMove = cardUnused ? 'swap_card' : 'swap_attack'
        if (r1DropPlayerTargets(G, ctx).length || (cardUnused && p.cards.some((_, i) => r1CardPlayable(G, ctx, i))))
            return
    }
    G.currentMove = 'turn_end'
    endR1Turn(G, ctx)
}
export function r1MoveTargets(G, ctx) {
    const p = actor(G, ctx)
    if (!p || G.winner != null || !alive(p) || !['maneuver', 'current_first', 'current_second'].includes(G.currentMove))
        return []
    return freeNeighbors(G, p.cellPosition)
}
export function r1CardPlayerTargets(G, ctx, index) {
    const p = actor(G, ctx)
    const name = p?.cards[index]?.Name
    if (!p || G.winner != null || !alive(p) || G.turn <= 1 || !['use_card', 'swap_card'].includes(G.currentMove))
        return []
    const change = name === CardChange.Name
    const range = change ? CHANGE_RANGE : r1AttackRange(G, name)
    if (!range || (change && (G.currentMove !== 'use_card' || G.moved))) return []
    return Object.values(G.players)
        .filter(
            (q) =>
                q.position !== p.position &&
                alive(q) &&
                !shielded(q) &&
                (change ? q.cellPosition !== p.cellPosition : q.energy > 1) &&
                distance(G, p.cellPosition, q.cellPosition) <= range
        )
        .map((q) => q.position)
}
export function r1CardTargets(G, ctx, index) {
    const p = actor(G, ctx)
    const name = p?.cards[index]?.Name
    if (!p || G.winner != null || !['use_card', 'swap_card'].includes(G.currentMove) || !alive(p)) return []
    if (G.currentMove === 'swap_card' && name === CardJumping.Name) return []
    const from = p.cellPosition
    if (placementNames.includes(name))
        return G.cells
            .filter(
                (c) =>
                    c.position >= 7 &&
                    c.position < 49 &&
                    !r1Occupants(G, c.position).length &&
                    !c.obstacle &&
                    distance(G, from, c.position) <= r1PlacementRange(G, name)
            )
            .map((c) => c.position)
    if (name === CardJumping.Name) return freeNeighbors(G, from).filter((to) => !!G.cells[to].obstacle)
    return playerCells(G, r1CardPlayerTargets(G, ctx, index))
}
export function r1DropPlayerTargets(G, ctx) {
    const p = actor(G, ctx)
    if (!p || G.winner != null || !alive(p) || p.energy < DROP_IN_MIN_ENERGY || !dropInPhase(G) || G.turn === 1)
        return []
    return Object.values(G.players)
        .filter(
            (q) =>
                q.position !== p.position &&
                alive(q) &&
                !shielded(q) &&
                !hangLoose(q) &&
                distance(G, p.cellPosition, q.cellPosition) <= DROP_IN_RANGE
        )
        .map((q) => q.position)
}
export function r1DropTargets(G, ctx) {
    return playerCells(G, r1DropPlayerTargets(G, ctx))
}
// Explicit player ID required when multiple legal opponents share a target hex.
// Cell-only calls remain safe for unambiguous targets.
function resolveTarget(G, ids, to, playerId) {
    const candidates = ids.filter((id) => G.players[id].cellPosition === to)
    if (playerId !== undefined) return candidates.includes(playerId) ? G.players[playerId] : null
    return candidates.length === 1 ? G.players[candidates[0]] : null
}
export function r1AttackTargetBlocks(G, ctx, range, targets, kind = 'card', playerIds = null) {
    const p = actor(G, ctx)
    if (!p || G.winner != null) return []
    const legal = new Set(
        playerIds ??
            Object.values(G.players)
                .filter(
                    (q) =>
                        targets.includes(q.cellPosition) &&
                        q.position !== p.position &&
                        alive(q) &&
                        !shielded(q) &&
                        (kind !== 'drop' || !hangLoose(q)) &&
                        (kind !== 'card' || q.energy > 1) &&
                        (kind !== 'change' || q.cellPosition !== p.cellPosition)
                )
                .map((q) => q.position)
    )
    const phaseReason = r1AttackUnavailableReason(G, ctx, range, [p.cellPosition], kind)
    return Object.values(G.players)
        .filter((q) => q.position !== p.position && !legal.has(q.position))
        .map((q) => {
            const code = isBeach(q.cellPosition)
                ? 'finished'
                : q.energy === 0
                ? 'fallen'
                : distance(G, p.cellPosition, q.cellPosition) > range
                ? 'range'
                : phaseReason
                ? 'phase'
                : shielded(q)
                ? 'protected'
                : kind === 'drop' && hangLoose(q)
                ? 'hangloose'
                : kind === 'change' && q.cellPosition === p.cellPosition
                ? 'samecell'
                : kind === 'card' && q.energy === 1
                ? 'minimum'
                : 'unavailable'
            return { id: q.cellPosition, playerId: q.position, code, reason: code === 'phase' ? phaseReason : null }
        })
}
// UI guidance shares the authoritative target calculation.
export function r1AttackUnavailableReason(G, ctx, range, targets, kind = 'drop') {
    const p = actor(G, ctx)
    if (G.winner != null) return 'Match finished.'
    if (['current_first', 'current_second'].includes(G.currentMove)) return 'Complete Surf Current movement first.'
    if (G.turn === 1) return 'Attacks unlock in round 2.'
    if (!p || p.energy === 0 || G.currentMove === 'recover') return 'Recover before attacking.'
    if (isBeach(p.cellPosition)) return 'You have reached the beach.'
    if (G.currentMove === 'swap_choice') return 'Choose whether to swap positions first.'
    if (kind === 'drop') {
        if (!dropInPhase(G)) return G.currentMove === 'discard' ? 'Resolve the discard first.' : 'Attack before moving.'
        if (p.energy < DROP_IN_MIN_ENERGY) return 'Drop In requires at least 2 energy.'
    } else if (!['use_card', 'swap_card'].includes(G.currentMove)) return 'Play at most one card per turn.'
    if (kind === 'change' && (G.currentMove !== 'use_card' || G.moved)) return 'Movement already used.'
    if (targets.length) return null
    const nearby = Object.values(G.players).filter(
        (q) => q.position !== p.position && distance(G, p.cellPosition, q.cellPosition) <= range
    )
    if (!nearby.length) return 'No opponent within ' + range + ' hexes.'
    if (nearby.every((q) => !alive(q))) return 'Nearby opponents are fallen or finished.'
    if (kind === 'card' && nearby.some((q) => alive(q) && !shielded(q) && q.energy === 1)) {
        return 'Unprotected opponents in range already have 1 energy; only Drop In can knock them off.'
    }
    if (kind === 'change' && nearby.filter(alive).every((q) => q.cellPosition === p.cellPosition))
        return 'Choose an opponent in another hex.'
    if (kind === 'drop' && nearby.some((q) => alive(q) && hangLoose(q)))
        return 'Nearby standing opponents are protected by Amulet or Hang Loose.'
    return 'Nearby standing opponents are protected by Amulet.'
}
export function r1CardPlayable(G, ctx, index) {
    const p = actor(G, ctx)
    const name = p?.cards[index]?.Name
    if (!name || G.winner != null) return false
    if (G.currentMove === 'recover') return name === CardLifeGuardFloat.Name && p.energy === 0
    if (!['use_card', 'swap_card'].includes(G.currentMove) || !alive(p)) return false
    if (G.currentMove === 'swap_card' && [CardJumping.Name, CardSurfCurrent.Name, CardChange.Name].includes(name))
        return false
    if (name === CardCoconut.Name) return Boolean(G.boardSize)
    if (name === CardEnergyX2.Name) return p.energy < MAX_ENERGY
    if (name === CardAmulet.Name) return !shielded(p)
    if (name === CardHangLoose.Name) return !shielded(p) && !hangLoose(p)
    if (name === CardSurfCurrent.Name) return freeNeighbors(G, p.cellPosition).length > 0
    return r1CardTargets(G, ctx, index).length > 0
}
export function recoverR1(G, ctx) {
    const p = actor(G, ctx)
    if (G.winner != null || G.currentMove !== 'recover' || p.energy !== 0) return INVALID_MOVE
    p.energy = 1
    p.fellOffTheBoard = -1
    G.currentMove = 'use_card'
    G.message = 'Recovered with 1 energy.'
}
function setCardVisualEvent(G, p, name, details = {}) {
    G.cardVisualEvent = {
        id: (G.cardVisualEvent?.id || 0) + 1,
        playerId: p.position,
        origin: p.cellPosition,
        name,
        round: G.turn,
        turnSlot: G.completedInRound,
        ...details,
    }
}
export function useR1Card(G, ctx, index, to, playerId) {
    if (!Number.isInteger(index) || !r1CardPlayable(G, ctx, index)) return INVALID_MOVE
    const p = actor(G, ctx)
    const name = p.cards[index].Name
    if (G.currentMove === 'recover') {
        setCardVisualEvent(G, p, name, { amount: 3, discarded: true })
        spend(G, p, index)
        p.energy = 3
        p.fellOffTheBoard = -1
        G.currentMove = 'maneuver'
        G.message = 'Recovered with Lifeguard Float.'
        return
    }
    const opponent = r1PlayerCard(name) ? resolveTarget(G, r1CardPlayerTargets(G, ctx, index), to, playerId) : null
    if (r1PlayerCard(name) && !opponent) return INVALID_MOVE
    if (
        [...placementNames, ...attackNames, CardJumping.Name, CardChange.Name].includes(name) &&
        !r1CardTargets(G, ctx, index).includes(to)
    )
        return INVALID_MOVE
    const amount =
        name === CardEnergyX2.Name
            ? Math.min(2, MAX_ENERGY - p.energy)
            : G.boardSize && name === CardHangLoose.Name
            ? Math.min(1, MAX_ENERGY - p.energy)
            : opponent && attackNames.includes(name)
            ? Math.min(attackDamage[name], opponent.energy - 1)
            : 0
    setCardVisualEvent(G, p, name, {
        to: Number.isInteger(to) ? to : null,
        targetId: opponent?.position ?? null,
        targetOrigin: opponent?.cellPosition ?? null,
        amount,
        discarded: !placementNames.includes(name) && name !== CardCoconut.Name && name !== CardAmulet.Name && name !== CardHangLoose.Name,
    })
    if (placementNames.includes(name)) {
        G.cells[to].obstacle = spend(G, p, index, 'board')
    } else if (name === CardCoconut.Name || name === CardAmulet.Name || name === CardHangLoose.Name) {
        p.activeCard.push(spend(G, p, index, 'active'))
        if (G.boardSize && name === CardHangLoose.Name) capEnergy(p, p.energy + 1)
    } else {
        spend(G, p, index)
        if (name === CardEnergyX2.Name) capEnergy(p, p.energy + 2)
        else if (attackNames.includes(name)) {
            const target = opponent
            const damage = Math.min(attackDamage[name], target.energy - 1)
            // Direct cards weaken opponents; only Drop In can cause a direct fall.
            target.energy -= damage
            G.message = name + ': Player ' + (target.position + 1) + ' loses ' + damage + ' energy.'
        } else if (name === CardChange.Name) {
            const from = p.cellPosition
            p.cellPosition = opponent.cellPosition
            opponent.cellPosition = from
            G.moved = true
            G.redirected = false
            G.message = 'Change: swapped positions with Player ' + (opponent.position + 1) + '.'
            arrive(G, ctx, p, from, p.cellPosition)
            G.currentMove = 'turn_end'
            endR1Turn(G, ctx)
            return
        } else if (name === CardJumping.Name) {
            relocate(G, p, to)
            G.moved = true
            G.message = 'Jumped safely onto ' + G.cells[to].obstacle.Name + '.'
            endR1Turn(G, ctx)
            return
        } else if (name === CardSurfCurrent.Name) {
            G.currentMove = 'current_first'
            G.message = 'Surf Current: choose your first mandatory step.'
            return
        }
    }
    if (G.currentMove === 'swap_card') continueAfterConquest(G, ctx, false)
    else continueAfterTactic(G, ctx)
}
// Both inputs are sorted descending. A matched tie belongs to the defender.
export function r1DropInLosses(attackDice, defenseDice) {
    let attackerLoss = 0
    let defenderLoss = 0
    for (let i = 0; i < Math.min(attackDice.length, defenseDice.length); i++) {
        if (attackDice[i] > defenseDice[i]) defenderLoss++
        else attackerLoss++
    }
    return { attackerLoss, defenderLoss }
}
export function r1DropIn(G, ctx, to, diceCount, playerId) {
    const q = resolveTarget(G, r1DropPlayerTargets(G, ctx), to, playerId)
    if (!q) return INVALID_MOVE
    const p = actor(G, ctx)
    const maxDice = r1MaxAttackDice(p.energy)
    const count = diceCount === undefined ? maxDice : diceCount
    if (!Number.isInteger(count) || count < 1 || count > maxDice) return INVALID_MOVE

    const roll = (n) => Array.from({ length: n }, () => ctx.random.D6()).sort((a, b) => b - a)
    G.atkDices = roll(count)
    G.defDices = roll(Math.min(DROP_IN_MAX_DICE, q.energy))
    const { attackerLoss, defenderLoss } = r1DropInLosses(G.atkDices, G.defDices)
    // Each matched pair costs its loser one energy; ties favor defense.
    // The attacker never risks their last energy; initiation remains free.
    const combatBefore = captureCombat(p, q)
    if (attackerLoss) hurt(G, ctx, p, attackerLoss, q)
    if (defenderLoss) hurt(G, ctx, q, defenderLoss, p)
    G.combatVisualEvent = resolvedCombat(G, combatBefore)
    G.dropResultSequence = (G.dropResultSequence || 0) + 1
    G.dropResult = {
        id: G.dropResultSequence,
        attackerId: p.position,
        defenderId: q.position,
        attackerLoss,
        defenderLoss,
    }
    G.message =
        'Drop In: Player ' +
        (p.position + 1) +
        ' loses ' +
        attackerLoss +
        ' energy; Player ' +
        (q.position + 1) +
        ' loses ' +
        defenderLoss +
        ' energy.' +
        (q.energy === 0 ? ' Player ' + (q.position + 1) + ' fell!' : '')
    if (q.energy === 0 && finishDominion(G)) { expireCoconut(G, p); return }
    if (q.energy === 0 && q.cellPosition !== p.cellPosition) {
        G.pendingSwap = { targetPlayerId: q.position, resumeMove: G.currentMove }
        G.currentMove = 'swap_choice'
    } else continueAfterTactic(G, ctx, G.currentMove)
}
export function r1ResolveSwap(G, ctx, accept) {
    const p = actor(G, ctx)
    const pending = G.pendingSwap
    const q = pending && G.players[pending.targetPlayerId]
    if (
        G.currentMove !== 'swap_choice' ||
        typeof accept !== 'boolean' ||
        !p ||
        !alive(p) ||
        (G.moved ? !r1ConquestPhase(pending?.resumeMove) : !['use_card', 'maneuver'].includes(pending?.resumeMove)) ||
        !q ||
        q.energy !== 0 ||
        q.position === p.position ||
        q.cellPosition === p.cellPosition
    )
        return INVALID_MOVE
    // Record the accepted public decision on this roll, not in transient UI text.
    if (G.dropResult?.attackerId === p.position && G.dropResult?.defenderId === q.position) {
        G.dropResult = { ...G.dropResult, conquestOutcome: accept ? 'swapped' : 'kept' }
    }
    G.pendingSwap = null
    if (!accept) {
        G.currentMove = pending.resumeMove
        G.message = 'Kept your position. Continue your turn.'
        return
    }
    const from = p.cellPosition
    const to = q.cellPosition
    // Exchange occupancy atomically, not by relocating one actor over the other.
    gainCoconutEnergy(p)
    p.cellPosition = to
    q.cellPosition = from
    G.moved = true
    G.redirected = false
    G.message = 'Swapped positions with Player ' + (q.position + 1) + '.'
    arrive(G, ctx, p, from, to)
    continueAfterConquest(G, ctx, ['use_card', 'swap_card'].includes(pending.resumeMove))
}
export function r1Maneuver(G, ctx, to) {
    if (!validCell(to) || !r1MoveTargets(G, ctx).includes(to)) return INVALID_MOVE
    const p = actor(G, ctx)
    const from = p.cellPosition
    const first = G.currentMove === 'current_first'
    if (first || G.currentMove === 'current_second') setCardVisualEvent(G, p, 'Surf Current', { discarded: false })
    relocate(G, p, to)
    G.moved = true
    // Each chosen edge-step resolves its own bounded terrain chain.
    G.redirected = false
    arrive(G, ctx, p, from, to)
    if (first && alive(p) && freeNeighbors(G, p.cellPosition).length) {
        G.currentMove = 'current_second'
        G.message = 'Surf Current: choose your mandatory second step.'
    } else endR1Turn(G, ctx)
}
export function r1QuickManeuver(G, ctx, to) {
    if (G.currentMove === 'use_card') {
        if (!r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx).includes(to)) return INVALID_MOVE
        G.currentMove = 'maneuver'
    }
    return r1Maneuver(G, ctx, to)
}
export function passR1(G, ctx) {
    if (G.winner != null) return INVALID_MOVE
    if (r1ConquestPhase(G.currentMove)) {
        G.currentMove = 'turn_end'
        endR1Turn(G, ctx)
        return
    }
    if (G.currentMove === 'use_card') {
        G.currentMove = 'maneuver'
        return
    }
    // Surf Current locks the turn to movement as soon as the card is played.
    if (G.currentMove === 'maneuver' && r1MoveTargets(G, ctx).length === 0) endR1Turn(G, ctx)
    else return INVALID_MOVE
}

export const SurfKingR1 = {
    name: 'SurfKingR1',
    minPlayers: 2,
    maxPlayers: 7,
    disableUndo: true,
    setup: setupR1,
    moves: {
        recover: recoverR1,
        useCard: useR1Card,
        dropIn: r1DropIn,
        resolveSwap: r1ResolveSwap,
        maneuver: r1Maneuver,
        quickManeuver: r1QuickManeuver,
        pass: passR1,
    },
    turn: {
        order: { first: (G) => G.order[0], next: (G) => G.nextPlayer },
        onBegin: beginR1Turn,
    },
    endIf: (G) => (G.winner !== null ? { winner: G.winner } : undefined),
}

// Local experimental variant; the reference R1 game remains selectable.
export const SurfKingR1Adaptive = { ...SurfKingR1, name: 'SurfKingR1Adaptive', setup: setupAdaptiveR1 }

// Separate local pilot preserves the Random and reference game definitions.
export const SurfKingR1StrategicDraft = {
    ...SurfKingR1Adaptive,
    name: 'SurfKingR1StrategicDraft',
    setup: setupStrategicDraftR1,
    moves: { ...SurfKingR1.moves, chooseStart: chooseR1Start },
    turn: {
        ...SurfKingR1.turn,
        order: { first: (G) => (G.draft ? G.draft.remainingPlayers[0] : G.order[0]), next: (G) => G.nextPlayer },
    },
}
