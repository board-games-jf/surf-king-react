// Bounded presentation-only records, never restorable gameplay state.
// Re-select and validate every scalar, including records read from storage.
const WINDOW = 12
const fail = () => { throw Object.assign(new Error('INVALID_CHECKPOINT'), { roomCode: 'INVALID_CHECKPOINT' }) }
const int = (value, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= min && value <= max
const hex = value => int(value, 0, 52)
const terrain = new Set(['Cyclone', 'Island', 'Stone', 'Storm', 'Shark'])
const cards = new Set([...terrain, 'Big wave', 'Change', 'Energy x2', 'Hang loose', 'Jumping', 'Lifeguard float',
    'Sunburn', 'Tsunami', 'Amulet', 'Surf Current', 'Coconut'])
const number = (value, min, max) => { if (!int(value, min, max)) fail(); return value }
const cell = value => { if (!hex(value)) fail(); return value }
const nullable = (value, check) => value == null ? null : check(value)
const enumValue = (value, allowed) => { if (!allowed.has(value)) fail(); return value }

function visualState(G, count) {
    if (!G || G.ruleset !== 'R1' || !Array.isArray(G.activeCellIds) ||
        G.activeCellIds.length > 53 || new Set(G.activeCellIds).size !== G.activeCellIds.length ||
        !Array.isArray(G.cells) || G.cells.length !== 53 || Object.keys(G.players || {}).length !== count) fail()
    const seat = value => number(value, 0, count - 1)
    const route = e => ({ id: number(e?.id, 1), playerId: seat(e.playerId), from: cell(e.from), via: cell(e.via), to: cell(e.to) })
    const dice = values => {
        if (!Array.isArray(values) || values.length > 2) fail()
        return values.map(value => number(value, 1, 6))
    }
    const card = G.cardVisualEvent
    const combat = G.combatVisualEvent
    const energy = G.terrainEnergyEvent
    const routes = G.cycloneTravelEvents ?? []
    if (!Array.isArray(routes) || routes.length > 53) fail()
    return {
        ruleset: 'R1', turn: number(G.turn, 1), winner: nullable(G.winner, seat),
        winnerReason: nullable(G.winnerReason, value => enumValue(value, new Set(['beach', 'dominion']))),
        activeCellIds: G.activeCellIds.map(cell),
        players: Object.fromEntries(Array.from({ length: count }, (_, id) => {
            const p = G.players[id]
            if (!p || p.position !== id || !Array.isArray(p.activeCard)) fail()
            return [id, { position: id, cellPosition: cell(p.cellPosition), energy: number(p.energy, 0, 5),
                fellOffTheBoard: number(p.fellOffTheBoard, -1),
                activeCard: p.activeCard.filter(c => c?.Name === 'Amulet' || c?.Name === 'Hang loose').map(c => ({ Name: c.Name })) }]
        })),
        cells: G.cells.map(c => ({ obstacle: c?.obstacle == null ? null : { Name: enumValue(c.obstacle.Name, terrain) } })),
        cardVisualEvent: card == null ? null : {
            id: number(card.id, 1), name: enumValue(card.name, cards), playerId: seat(card.playerId),
            origin: nullable(card.origin, cell), to: nullable(card.to, cell), targetId: nullable(card.targetId, seat),
            targetOrigin: nullable(card.targetOrigin, cell), amount: number(card.amount ?? 0, 0, 5),
            discarded: card.discarded === true,
        },
        combatVisualEvent: combat == null ? null : {
            id: number(combat.id, 1), attackerId: seat(combat.attackerId), defenderId: seat(combat.defenderId),
            attackerLoss: number(combat.attackerLoss, 0, 5), defenderLoss: number(combat.defenderLoss, 0, 5),
            attackerDice: dice(combat.attackerDice), defenderDice: dice(combat.defenderDice),
        },
        terrainEnergyEvent: energy == null ? null : {
            id: number(energy.id, 1), playerId: seat(energy.playerId), source: enumValue(energy.source, terrain),
            amount: number(energy.amount, 0, 5), direction: energy.direction === 'gain' ? 'gain' : 'loss',
        },
        cycloneTravelEvent: nullable(G.cycloneTravelEvent, route),
        cycloneTravelEvents: routes.map(route),
    }
}
function publicVisualFrame(frame, count) {
    if (!frame || !int(frame.fromRevision, 0) || !int(frame.revision, frame.fromRevision + 1)) fail()
    return { fromRevision: frame.fromRevision, revision: frame.revision, visual: visualState(frame.visual, count) }
}

// A frame window is an optional backward-compatible checkpoint field. An old
// checkpoint starts an empty window; existing history is not fabricated.
function readVisualWindow(frames, count, revision) {
    if (frames === undefined) return []
    if (!Array.isArray(frames) || frames.length > WINDOW) fail()
    const result = frames.map(frame => publicVisualFrame(frame, count))
    for (let i = 1; i < result.length; i++) if (result[i].fromRevision !== result[i - 1].revision) fail()
    if (result.length && result[result.length - 1].revision !== revision) fail()
    return result
}
function appendVisualFrame(frames, fromRevision, revision, G, count) {
    return [...(frames || []), publicVisualFrame({ fromRevision, revision, visual: G }, count)].slice(-WINDOW)
}

module.exports = { appendVisualFrame, readVisualWindow, publicVisualFrame, WINDOW }
