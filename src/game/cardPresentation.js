// Public card presentation only. The engine has already accepted and resolved the card.
const durations = Object.freeze({
    'Sunburn': 3000, 'Big wave': 2700, 'Tsunami': 4400, 'Amulet': 4000,
    'Hang loose': 2000, 'Stone': 2700, 'Storm': 3000, 'Cyclone': 3400,
    'Island': 4400, 'Shark': 1200, 'Energy': 3000, 'Energy x2': 3000,
    'Energy x3': 3000, 'Coconut': 3000, 'Lifeguard float': 5200,
    'Swimming fin': 3000, 'Bottled water': 1200, 'Jumping': 2150,
    'Surf Current': 2500, 'Change': 1100,
})
const directDamage = ['Sunburn', 'Big wave']
const gains = ['Energy', 'Energy x2', 'Energy x3', 'Coconut', 'Lifeguard float', 'Swimming fin', 'Hang loose']
const validHex = (id, G) => Number.isInteger(id) && id >= 0 && id < 53 && (!G.activeCellIds || G.activeCellIds.includes(id))
const validPlayer = (id, G) => id != null && Number.isInteger(id) && !!G.players?.[id]

// Capture only public facts before Classic mutates the card, cells and riders.
export function captureClassicCard(G, playerId, cardPos, args) {
    const player = G.players[playerId]
    const name = player.cards[cardPos]?.Name
    const to = args?.[0]
    const targetId = [...directDamage, 'Change'].includes(name) ? G.cells[to]?.player?.position : null
    return {
        name, playerId: player.position, origin: player.cellPosition, to: validHex(to, G) ? to : null,
        targetId: targetId ?? null, targetOrigin: G.players[targetId]?.cellPosition ?? null,
        riders: Object.values(G.players).map(p => ({ id: p.position, cell: p.cellPosition, energy: p.energy })),
    }
}

// Called after a successful Classic card, before any next-turn processing.
export function resolvedClassicCard(G, before) {
    const { name, playerId, origin, to, targetId, targetOrigin, riders } = before
    const prior = id => riders.find(p => p.id === id)
    const actualDelta = id => G.players[id]?.energy - prior(id)?.energy
    const amount = directDamage.includes(name) ? Math.max(0, -actualDelta(targetId)) :
        gains.includes(name) ? Math.max(0, actualDelta(playerId)) : 0
    const affected = name === 'Tsunami' ? riders.filter(p =>
        G.players[p.id]?.cellPosition !== p.cell || G.players[p.id]?.energy !== p.energy).map(p => p.id) : []
    return { id: (G.cardVisualEvent?.id || 0) + 1, name, playerId, origin, to,
        targetId, targetOrigin, amount: Number.isFinite(amount) ? amount : 0, affected }
}

// No hands, card indices or deck identities are projected to renderers.
export function collectCardCue(previous, current) {
    if (!previous || !current || previous.ruleset !== current.ruleset) return null
    const e = current.cardVisualEvent
    if (!e || !Number.isInteger(e.id) || e.id <= (previous.cardVisualEvent?.id ?? 0) ||
        !Object.prototype.hasOwnProperty.call(durations, e.name) || !validPlayer(e.playerId, current)) return null
    const classic = current.ruleset !== 'R1'
    const name = e.name
    const targetId = validPlayer(e.targetId, current) ? e.targetId : null
    const to = validHex(e.to, current) ? e.to : null
    const amount = Number.isFinite(e.amount) && e.amount >= 0 ? e.amount : 0
    const direction = directDamage.includes(name) || (!classic && name === 'Tsunami') ? 'loss' :
        gains.includes(name) ? 'gain' : null
    const affected = classic && name === 'Tsunami' && Array.isArray(e.affected)
        ? [...new Set(e.affected.filter(id => validPlayer(id, current)))] : []
    const durationMs = name === 'Hang loose' && amount > 0 ? durations['Energy x2'] :
        classic && ['Tsunami', 'Jumping'].includes(name) ? 1200 : durations[name]
    return { key: 'card:' + e.id, kind: 'card', id: e.id, name, playerId: e.playerId,
        origin: validHex(e.origin, current) ? e.origin : null, to, targetId,
        targetOrigin: validHex(e.targetOrigin, current) ? e.targetOrigin : null,
        amount, direction, affected, durationMs, classic, discarded: e.discarded === true }
}
