const { isDeepStrictEqual } = require('node:util')
const { createPrivateRooms } = require('./privateRooms.cjs')
const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }

// Detached candidates never execute real timers. Both human requests and
// captured bot work use the same storage CAS before any result is published.
// Single-instance preview; storage CAS is a second fence, not a distributed
// scheduling or production failover claim.
function createTransactionalRooms({ repository, authority, botDelay = 1200,
    schedule = (callback, delay) => setTimeout(callback, delay),
    cancel = timer => clearTimeout(timer), now = Date.now }) {
    let tail = Promise.resolve()
    let closed = false
    let armed = null
    let tickQueued = false
    let cursor = ''
    let failures = 0

    function enqueue(work) {
        const result = tail.then(() => {
            if (closed) fail('TEMPORARY_UNAVAILABLE')
            return work()
        })
        tail = result.catch(() => {})
        return result
    }

    async function transaction(actor, input, bot = false) {
        const stored = await repository.load()
        const jobs = new Map()
        const capture = id => callback => { jobs.set(id, callback) }
        const candidateAuthority = {
            ...authority,
            createOnlineMatch: options => authority.createOnlineMatch({ ...options, schedule: capture(options.id) }),
            restoreOnlineMatch: (saved, options) => authority.restoreOnlineMatch(saved, { ...options, schedule: capture(saved.id) }),
        }
        const candidate = createPrivateRooms({ authority: candidateAuthority, restoredCheckpoint: stored.checkpoint, now })
        try {
            let value, selected
            if (bot && jobs.size) {
                const ids = [...jobs.keys()].sort()
                selected = ids.find(id => id > cursor) || ids[0]
                const callback = jobs.get(selected)
                jobs.delete(selected)
                callback() // Candidate's existing seat/revision/receipt validation.
            } else if (actor) value = candidate.handle(actor, input)
            const next = candidate.checkpoint()
            if (!isDeepStrictEqual(stored.checkpoint, next)) {
                if (!await repository.compareAndSwap(stored.generation, next)) fail('STALE_REVISION')
            }
            // Even an uncertain commit is never acknowledged. The next request
            // reloads storage and reuses the original engine command receipt.
            return { value, selected, pending: jobs.size > 0 }
        } finally { candidate.stop() }
    }

    function disarm() {
        const ticket = armed
        armed = null
        if (ticket?.timer !== undefined) cancel(ticket.timer)
    }

    function arm(pending) {
        if (closed || !pending) { disarm(); return }
        if (armed || tickQueued) return
        const ticket = {}
        armed = ticket
        try {
            ticket.timer = schedule(() => {
                if (closed || armed !== ticket) return Promise.resolve()
                armed = null
                tickQueued = true
                return enqueue(async () => {
                    let pending = false
                    try {
                        const result = await transaction(null, null, true)
                        if (result.selected) cursor = result.selected
                        failures = 0
                        pending = result.pending
                    } catch {
                        // Bounded retry only for previously committed eligible
                        // work. Re-read state; never replay a detached candidate.
                        pending = ++failures < 3
                    } finally {
                        tickQueued = false
                        arm(pending)
                    }
                }).catch(() => { tickQueued = false })
            }, botDelay)
            ticket.timer?.unref?.()
        } catch { armed = null }
    }

    return {
        async start() {
            return enqueue(async () => {
                const result = await transaction(null, null)
                failures = 0
                arm(result.pending)
            })
        },
        async handle(actor, input) {
            if (!actor || typeof actor.subject !== 'string' || !actor.subject) fail('UNAUTHENTICATED')
            return enqueue(async () => {
                const result = await transaction(actor, input)
                failures = 0
                arm(result.pending)
                return result.value
            })
        },
        async stop() {
            closed = true
            disarm()
            await tail
        },
    }
}
module.exports = { createTransactionalRooms }
