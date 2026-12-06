// Public action metadata only. The durable ledger is append-only and revisions
// are strictly increasing. A fixed-size backward cursor remains stable as new
// commands commit; never expose receipt keys, arguments or private snapshots.
const ACTION_TYPES = new Set(['quickManeuver', 'maneuver', 'dropIn', 'useCard', 'recover', 'pass', 'resolveSwap', 'abandon'])
const CARD_NAMES = new Set(['Cyclone', 'Island', 'Stone', 'Storm', 'Shark', 'Big wave', 'Change', 'Energy x2',
    'Hang loose', 'Jumping', 'Lifeguard float', 'Sunburn', 'Tsunami', 'Amulet', 'Surf Current', 'Coconut'])
const PAGE_SIZE = 50
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const hex = n => integer(n, 0, 52)
const dice = values => Array.isArray(values) && values.length <= 2 && values.every(n => integer(n, 1, 6))

// Re-select every nested wire field, even when restoring trusted storage.
// Only public visual outcomes and fixed labels may be published.
function publicDetail(d, seatCount) {
    const player = id => integer(id, 0, seatCount - 1)
    if (!d || typeof d !== 'object') return null
    if (d.kind === 'player' && player(d.playerId)) return { kind: 'player', playerId: d.playerId }
    if (d.kind === 'hex' && hex(d.id)) return { kind: 'hex', id: d.id, landed: d.landed === true, origin: d.origin === true }
    if (d.kind === 'energy' && integer(d.delta, -5, 5)) return { kind: 'energy', delta: d.delta,
        ...(['own', 'target'].includes(d.subject) ? { subject: d.subject } : {}) }
    if (d.kind === 'dice' && dice(d.attack) && dice(d.defense)) {
        const bound = Math.min(d.attack.length, d.defense.length)
        const losses = integer(d.attackerLoss, 0, bound) && integer(d.defenderLoss, 0, bound)
        return { kind: 'dice', attack: d.attack.slice(), defense: d.defense.slice(),
            ...(losses ? { attackerLoss: d.attackerLoss, defenderLoss: d.defenderLoss } : {}) }
    }
    if (d.kind === 'result' && d.text === 'Tie') return { kind: 'result', text: 'Tie' }
    if (d.kind === 'fall' && d.text === 'Fell off the board') return { kind: 'fall', text: 'Fell off the board',
        ...(player(d.playerId) ? { playerId: d.playerId } : {}) }
    if (d.kind === 'terrain') {
        const subject = player(d.playerId) ? { playerId: d.playerId } : {}
        if (d.name === 'Cyclone' && hex(d.from) && hex(d.to)) return { kind: 'terrain', name: 'Cyclone', from: d.from, to: d.to, ...subject }
        if (['Shark', 'Stone', 'Storm', 'Island'].includes(d.name) && hex(d.id) && integer(d.delta, -5, 5))
            return { kind: 'terrain', name: d.name, id: d.id, delta: d.delta, zeroLoss: d.zeroLoss === true, ...subject }
    }
    return null
}

function publicEvent(event, seatCount) {
    if (!Number.isSafeInteger(event?.revision) || event.revision < 1 ||
        !integer(event.seat, 0, seatCount - 1) || !ACTION_TYPES.has(event.type)) fail('INVALID_CHECKPOINT')
    const result = { revision: event.revision, seat: event.seat, type: event.type }
    if (Number.isSafeInteger(event.round) && event.round >= 1) result.round = event.round
    if (event.type === 'useCard' && CARD_NAMES.has(event.cardName)) result.cardName = event.cardName
    if (event.type === 'resolveSwap' && typeof event.swapAccepted === 'boolean') result.swapAccepted = event.swapAccepted
    if (Array.isArray(event.details)) result.details = event.details.slice(0, 128).map(d => publicDetail(d, seatCount)).filter(Boolean)
    return result
}
const fail = roomCode => { throw Object.assign(new Error(roomCode), { roomCode }) }

function publicHistoryPage(events, beforeRevision, seatCount) {
    if (beforeRevision !== null && (!Number.isSafeInteger(beforeRevision) || beforeRevision < 1)) fail('INVALID_REQUEST')
    const end = beforeRevision === null ? events.length : events.findIndex(event => event.revision >= beforeRevision)
    const stop = end < 0 ? events.length : end
    const start = Math.max(0, stop - PAGE_SIZE)
    const page = events.slice(start, stop).map(event => publicEvent(event, seatCount))
    return { events: page, nextBeforeRevision: start > 0 ? page[0].revision : null }
}
module.exports = { publicHistoryPage, publicEvent }
