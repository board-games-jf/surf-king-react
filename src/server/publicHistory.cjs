// Public action metadata only. The durable ledger is append-only and revisions
// are strictly increasing. A fixed-size backward cursor remains stable as new
// commands commit; never expose receipt keys, arguments or private snapshots.
const ACTION_TYPES = new Set(['quickManeuver', 'maneuver', 'dropIn', 'useCard', 'recover', 'pass', 'resolveSwap'])
const PAGE_SIZE = 50
const fail = roomCode => { throw Object.assign(new Error(roomCode), { roomCode }) }

function publicHistoryPage(events, beforeRevision, seatCount) {
    if (beforeRevision !== null && (!Number.isSafeInteger(beforeRevision) || beforeRevision < 1)) fail('INVALID_REQUEST')
    const end = beforeRevision === null ? events.length : events.findIndex(event => event.revision >= beforeRevision)
    const stop = end < 0 ? events.length : end
    const start = Math.max(0, stop - PAGE_SIZE)
    const page = events.slice(start, stop).map(event => {
        if (!Number.isSafeInteger(event.revision) || event.revision < 1 ||
            !Number.isInteger(event.seat) || event.seat < 0 || event.seat >= seatCount ||
            !ACTION_TYPES.has(event.type)) fail('INVALID_CHECKPOINT')
        return { revision: event.revision, seat: event.seat, type: event.type }
    })
    return { events: page, nextBeforeRevision: start > 0 ? page[0].revision : null }
}
module.exports = { publicHistoryPage }
