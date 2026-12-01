const { createPrivateRooms } = require('./privateRooms.cjs')

const origin = 'http://localhost:3002'
const statuses = {
    UNAUTHENTICATED: 401, FORBIDDEN: 403, ROOM_NOT_FOUND: 404,
    STALE_REVISION: 409, ROOM_FULL: 409, ALREADY_IN_ROOM: 409, NICKNAME_IN_USE: 409,
    INVALID_NICKNAME: 400, INVALID_REQUEST: 400, INVALID_SETUP: 400,
    ROOM_LIMIT: 503, RATE_LIMITED: 429, TEMPORARY_UNAVAILABLE: 503,
    INVALID_ACTION: 400, COMMAND_CONFLICT: 409, NOT_READY: 409, MATCH_UNAVAILABLE: 409,
}
function send(res, status, data) {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.end(JSON.stringify(data))
}

async function body(req) {
    const length = req.headers['content-length']
    if (length && (!/^\d+$/.test(length) || Number(length) > 8192)) throw new Error('INVALID_REQUEST')
    const chunks = []
    let size = 0
    for await (const chunk of req) {
        size += chunk.length
        if (size > 8192) throw new Error('INVALID_REQUEST')
        chunks.push(chunk)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

// Shared authenticated gateway. Local policy remains the default; an explicit
// hosting adapter supplies its own exact-origin/proxy boundary. No CORS.
// Every request verifies the presented access token with the configured provider.
// Identity comes only from the provider result; cosmetics never grant authority.
function localRequestAllowed(req) {
    return req.headers.host === 'localhost:3002' && req.headers.origin === origin &&
        ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
        !req.headers['x-forwarded-for'] && !req.headers['x-forwarded-host'] && !req.headers['x-forwarded-proto'] && !req.headers.forwarded
}
function createPrivateRoomGateway({ verify, service = createPrivateRooms(), now = Date.now, requestAllowed = localRequestAllowed }) {
    let minute = -1
    let requests = 0
    const subjects = new Map()
    return async function privateRoomGateway(req, res) {
        const error = code => send(res, statuses[code] || 500, { error: code })
        if (req.method !== 'POST' || !requestAllowed(req)) {
            return error('FORBIDDEN')
        }
        if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || '')) return error('INVALID_REQUEST')
        const authorization = req.headers.authorization || ''
        if (authorization.length > 8192 || !/^Bearer [A-Za-z0-9._-]+$/.test(authorization)) return error('UNAUTHENTICATED')
        const current = Math.floor(now() / 60000)
        if (minute !== current) { minute = current; requests = 0; subjects.clear() }
        if (++requests > 300) return error('RATE_LIMITED')
        let input
        try { input = await body(req) } catch { return error('INVALID_REQUEST') }
        let actor
        try { actor = await verify(authorization.slice(7)) } catch { return error('TEMPORARY_UNAVAILABLE') }
        if (!actor || typeof actor.subject !== 'string' || !actor.subject) return error('UNAUTHENTICATED')
        const count = (subjects.get(actor.subject) || 0) + 1
        subjects.set(actor.subject, count)
        if (count > 60) return error('RATE_LIMITED')
        try {
            return send(res, 200, await service.handle(actor, input))
        } catch (reason) {
            return error(Object.hasOwn(statuses, reason.roomCode) ? reason.roomCode : 'TEMPORARY_UNAVAILABLE')
        }
    }
}

module.exports = { createPrivateRoomGateway }
