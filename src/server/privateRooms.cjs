const { randomBytes, createHash } = require('node:crypto')

function createPrivateRooms({ now = Date.now, random, digest, authority }) {
    const rooms = new Map()
    const levels = ['easy', 'medium', 'hard']
    const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }
    const nickname = value => {
        if (typeof value !== 'string') fail('INVALID_NICKNAME')
        const name = value.normalize('NFKC').trim().replace(/\s+/gu, ' ')
        if (!name || name.length > 40 || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name)) fail('INVALID_NICKNAME')
        return name
    }
    const nameKey = value => value.toLowerCase()
    const botName = (seat, controller) => `Player ${seat + 1} · ${controller[0].toUpperCase() + controller.slice(1)} bot`
    const findMember = (room, subject) => room.seats.find(seat => seat.subject === subject)
    const mine = subject => [...rooms.values()].find(room => findMember(room, subject))
    const frozenSetup = room => ({
        ruleset: room.setup.ruleset, positions: room.setup.positions, numPlayers: room.seats.length,
        controllers: room.seats.map(seat => seat.controller),
    })
    const supported = room => Boolean(authority?.supportsOnlineMatch(frozenSetup(room)))
    const readyToStart = room => room.seats.every(seat => seat.controller !== 'human' || (seat.subject && seat.ready))
    const project = (room, actor) => ({
        id: room.id, revision: room.revision,
        setup: { ruleset: room.setup.ruleset, positions: room.setup.positions, numPlayers: room.seats.length },
        viewerSeat: findMember(room, actor.subject).id,
        hostSeat: findMember(room, room.host).id,
        seats: room.seats.map(seat => ({
            id: seat.id, controller: seat.controller, occupied: Boolean(seat.subject) || seat.controller !== 'human',
            nickname: seat.subject ? seat.nickname : seat.controller === 'human' ? null : botName(seat.id, seat.controller),
            ready: seat.controller !== 'human' || Boolean(seat.ready),
        })),
        inviteExpiresAt: room.inviteExpiresAt,
        canStart: !room.match && room.host === actor.subject && supported(room) && readyToStart(room),
        startSupported: !room.match && supported(room),
        match: room.match ? room.match.view(findMember(room, actor.subject).id) : null,
    })
    function setup(value) {
        if (!value || value.ruleset !== 'adaptive' ||
            !Number.isInteger(value.numPlayers) || value.numPlayers < 2 || value.numPlayers > 7 ||
            value.positions !== 'random' ||
            !Array.isArray(value.controllers) || value.controllers.length !== value.numPlayers ||
            value.controllers[0] !== 'human' || value.controllers.some(c => c !== 'human' && !levels.includes(c))) fail('INVALID_SETUP')
        return { ruleset: value.ruleset, positions: value.positions, numPlayers: value.numPlayers, controllers: value.controllers.slice() }
    }
    function rotate(room) {
        const invite = random(32)
        room.inviteDigest = digest(invite)
        room.inviteExpiresAt = now() + 60 * 60 * 1000
        return invite
    }
    function uniqueName(room, name, except) {
        if (room.seats.some(s => s.id !== except &&
            ((s.subject && nameKey(s.nickname) === nameKey(name)) ||
                (s.controller !== 'human' && nameKey(botName(s.id, s.controller)) === nameKey(name))))) fail('NICKNAME_IN_USE')
    }
    function handle(actor, input) {
        if (!actor || typeof actor.subject !== 'string' || !actor.subject) fail('UNAUTHENTICATED')
        if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_REQUEST')
        const action = input.action
        if (action === 'mine') {
            const room = mine(actor.subject)
            return { room: room ? project(room, actor) : null }
        }
        if (action === 'create' || action === 'createSolo') {
            const existing = mine(actor.subject)
            if (existing) return { room: project(existing, actor) }
            if (rooms.size >= 64) fail('ROOM_LIMIT')
            const config = setup(input.setup)
            const solo = action === 'createSolo'
            if (solo && (config.controllers.slice(1).some(controller => !levels.includes(controller)) ||
                !authority?.supportsOnlineMatch(config))) fail('INVALID_SETUP')
            const name = nickname(actor.nickname)
            const room = {
                id: random(16), host: actor.subject, revision: 1, setup: config, sequence: 1,
                seats: config.controllers.map((controller, id) => ({ id, controller, subject: null, nickname: null, ready: false, joined: 0 })),
            }
            uniqueName(room, name, 0)
            Object.assign(room.seats[0], { subject: actor.subject, nickname: name, joined: 1 })
            if (solo) {
                room.match = authority.createOnlineMatch({ setup: config, id: random(16), seed: random(32) })
                room.seats[0].ready = true
                room.inviteDigest = null
                room.inviteExpiresAt = 0
                rooms.set(room.id, room)
                room.match.startBots()
                return { room: project(room, actor) }
            }
            const invite = rotate(room)
            rooms.set(room.id, room)
            return { room: project(room, actor), invite }
        }
        if (action === 'join') {
            if (typeof input.invite !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(input.invite)) fail('ROOM_NOT_FOUND')
            const key = digest(input.invite)
            const room = [...rooms.values()].find(r => r.inviteDigest === key && r.inviteExpiresAt > now())
            if (!room) fail('ROOM_NOT_FOUND')
            if (findMember(room, actor.subject)) return { room: project(room, actor) }
            if (mine(actor.subject)) fail('ALREADY_IN_ROOM')
            const seat = room.seats.find(s => s.controller === 'human' && !s.subject)
            if (!seat) fail('ROOM_FULL')
            const name = nickname(actor.nickname)
            uniqueName(room, name, seat.id)
            Object.assign(seat, { subject: actor.subject, nickname: name, ready: false, joined: ++room.sequence })
            room.revision++
            return { room: project(room, actor) }
        }
        const room = rooms.get(input.roomId)
        const member = room && findMember(room, actor.subject)
        if (!member) fail('ROOM_NOT_FOUND')
        if (action === 'get') return { room: project(room, actor) }
        if (action === 'matchCommand') {
            if (!room.match) fail('MATCH_UNAVAILABLE')
            if (Object.hasOwn(input, 'playerID') || Object.hasOwn(input, 'seat') || Object.hasOwn(input, 'subject')) fail('FORBIDDEN')
            if (Object.keys(input).sort().join(',') !== 'action,commandId,expectedRevision,intent,matchId,protocolVersion,roomId') fail('INVALID_ACTION')
            const { commandId, expectedRevision, intent, matchId, protocolVersion } = input
            room.match.submit(member.id, { commandId, expectedRevision, intent, matchId, protocolVersion })
            return { room: project(room, actor) }
        }
        // A repeated start from the original host cannot create or reset another match.
        if (action === 'startMatch' && room.match && room.host === actor.subject &&
            input.revision === room.startedFromRevision) return { room: project(room, actor) }
        if (room.match) fail('MATCH_UNAVAILABLE')
        if (input.revision !== room.revision) fail('STALE_REVISION')
        if (action === 'startMatch') {
            if (room.host !== actor.subject) fail('FORBIDDEN')
            if (!supported(room)) fail('MATCH_UNAVAILABLE')
            if (!readyToStart(room)) fail('NOT_READY')
            // Initialize the real engine before publishing any lobby mutation.
            const match = authority.createOnlineMatch({
                setup: frozenSetup(room), id: random(16), seed: random(32),
            })
            room.match = match
            room.startedFromRevision = room.revision
            room.inviteDigest = null
            room.inviteExpiresAt = 0
            room.revision++
            match.startBots()
            return { room: project(room, actor) }
        }
        if (action === 'ready') {
            if (typeof input.ready !== 'boolean') fail('INVALID_REQUEST')
            member.ready = input.ready
        } else if (action === 'leave') {
            Object.assign(member, { subject: null, nickname: null, ready: false, joined: 0 })
            const remaining = room.seats.filter(s => s.subject).sort((a, b) => a.joined - b.joined)
            if (!remaining.length) rooms.delete(room.id)
            else {
                if (room.host === actor.subject) {
                    room.host = remaining[0].subject
                    room.inviteDigest = null
                    room.inviteExpiresAt = 0
                }
                room.revision++
            }
            return { room: null }
        } else if (action === 'rotateInvite' || action === 'setController') {
            if (room.host !== actor.subject) fail('FORBIDDEN')
            if (action === 'rotateInvite') {
                const invite = rotate(room)
                room.revision++
                return { room: project(room, actor), invite }
            }
            const seat = Number.isInteger(input.seat) && room.seats[input.seat]
            if (!seat || seat.subject || (input.controller !== 'human' && !levels.includes(input.controller))) fail('INVALID_SETUP')
            if (input.controller !== 'human') uniqueName(room, botName(seat.id, input.controller), seat.id)
            seat.controller = input.controller
            room.seats.forEach(s => { s.ready = false })
        } else fail('INVALID_REQUEST')
        room.revision++
        return { room: project(room, actor) }
    }
    // A single event-loop owner mutates rooms synchronously after authentication.
    // Persistence, presence/grace and cross-process transactions are later gates.
    return { handle }
}

module.exports = {
    createPrivateRooms: (options = {}) => createPrivateRooms({
        random: size => randomBytes(size).toString('base64url'),
        digest: value => createHash('sha256').update(value).digest('hex'),
        ...options,
    }),
}
