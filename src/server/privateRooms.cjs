const { randomBytes, createHash } = require('node:crypto')
const FINISHED_ROOM_TTL_MS = 24 * 60 * 60 * 1000

function createPrivateRooms({ now = Date.now, random, digest, authority, restoredCheckpoint }) {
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
    const resultExpiresAt = room => {
        const finishedAt = room.match?.finishedAt()
        return finishedAt == null ? null : finishedAt + FINISHED_ROOM_TTL_MS
    }
    function expireFinishedRooms() {
        const time = now()
        for (const room of rooms.values()) {
            const expiresAt = resultExpiresAt(room)
            if (expiresAt != null && time >= expiresAt) {
                room.match.stopBots()
                rooms.delete(room.id)
            }
        }
    }
    const frozenSetup = room => ({
        ruleset: room.setup.ruleset, positions: room.setup.positions, numPlayers: room.seats.length,
        controllers: room.seats.map(seat => seat.controller),
    })
    const supported = room => Boolean(authority?.supportsOnlineMatch(frozenSetup(room)))
    const rematchLobby = room => [...rooms.values()].find(candidate => !candidate.match &&
        candidate.rematchSource?.roomId === room.id && candidate.rematchSource.matchId === room.match?.id)
    const readyToStart = room => room.seats.every(seat => seat.controller !== 'human' || (seat.subject && seat.ready))
    const project = (room, actor) => ({
        id: room.id, revision: room.revision,
        setup: { ruleset: room.setup.ruleset, positions: room.setup.positions, numPlayers: room.seats.length },
        viewerSeat: findMember(room, actor.subject).id,
        hostSeat: findMember(room, room.host).id,
        seats: room.seats.map(seat => ({
            id: seat.id, controller: seat.controller, occupied: Boolean(seat.subject) || seat.controller !== 'human',
            nickname: seat.subject || (room.match && seat.controller === 'human') ? seat.nickname : seat.controller === 'human' ? null : botName(seat.id, seat.controller),
            ready: seat.controller !== 'human' || Boolean(seat.ready),
        })),
        inviteExpiresAt: room.inviteExpiresAt,
        canStart: !room.match && room.host === actor.subject && supported(room) && readyToStart(room),
        startSupported: !room.match && supported(room),
        canLeave: !room.match || room.match.isFinished(),
        canAbandon: Boolean(room.match && !room.match.isFinished() && typeof room.match.abandon === 'function'),
        rematchLobby: !room.match && Boolean(room.rematchSource),
        rematchAvailable: Boolean(room.match?.isFinished() && rematchLobby(room)),
        canRematch: Boolean(room.match?.isFinished() && (room.host === actor.subject || rematchLobby(room))),
        resultExpiresAt: resultExpiresAt(room),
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
    // Release only the authenticated subject; preserve the immutable terminal
    // match for other members. Admission calls this only after validation.
    function releaseMember(room, subject) {
        const member = findMember(room, subject)
        // A finished match retains the frozen seat/controller and display name,
        // not the departing member's authenticated subject or access rights.
        Object.assign(member, room.match ? { subject: null, ready: false } :
            { subject: null, nickname: null, ready: false, joined: 0 })
        const remaining = room.seats.filter(s => s.subject).sort((a, b) => a.joined - b.joined)
        if (!remaining.length) {
            room.match?.stopBots()
            rooms.delete(room.id)
        }
        else {
            if (room.host === subject) {
                room.host = remaining[0].subject
                room.inviteDigest = null
                room.inviteExpiresAt = 0
            }
            room.revision++
        }
    }
    function createAdmission(actor, config, solo, existing, rematchSource) {
        const freesRoom = existing && existing.seats.filter(s => s.subject).length === 1
        if (rooms.size >= 64 && !freesRoom) fail('ROOM_LIMIT')
        const hostSeat = config.controllers.indexOf('human')
        if (hostSeat < 0 || (solo && (config.controllers.filter(controller => controller === 'human').length !== 1 ||
            !authority?.supportsOnlineMatch(config)))) fail('INVALID_SETUP')
        const name = nickname(actor.nickname)
        const room = {
            id: random(16), host: actor.subject, revision: 1, setup: config, sequence: 1,
            ...(rematchSource ? { rematchSource } : {}),
            seats: config.controllers.map((controller, id) => ({ id, controller, subject: null, nickname: null, ready: false, joined: 0 })),
        }
        uniqueName(room, name, hostSeat)
        Object.assign(room.seats[hostSeat], { subject: actor.subject, nickname: name, joined: 1 })
        if (solo) {
            room.match = authority.createOnlineMatch({ setup: config, id: random(16), seed: random(32), now })
            room.seats[hostSeat].ready = true
            room.inviteDigest = null
            room.inviteExpiresAt = 0
            if (existing) releaseMember(existing, actor.subject)
            rooms.set(room.id, room)
            room.match.startBots()
            return { room: project(room, actor) }
        }
        const invite = rotate(room)
        if (existing) releaseMember(existing, actor.subject)
        rooms.set(room.id, room)
        return { room: project(room, actor), invite }
    }
    function joinAdmission(actor, room) {
        if (findMember(room, actor.subject)) return { room: project(room, actor) }
        const existing = mine(actor.subject)
        if (existing && !existing.match?.isFinished()) fail('ALREADY_IN_ROOM')
        const seat = room.seats.find(s => s.controller === 'human' && !s.subject)
        if (!seat) fail('ROOM_FULL')
        const name = nickname(actor.nickname)
        uniqueName(room, name, seat.id)
        if (existing) releaseMember(existing, actor.subject)
        Object.assign(seat, { subject: actor.subject, nickname: name, ready: false, joined: ++room.sequence })
        room.revision++
        return { room: project(room, actor) }
    }

    function handle(actor, input) {
        if (!actor || typeof actor.subject !== 'string' || !actor.subject) fail('UNAUTHENTICATED')
        if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_REQUEST')
        expireFinishedRooms()
        const action = input.action
        if (action === 'mine') {
            const room = mine(actor.subject)
            return { room: room ? project(room, actor) : null }
        }
        if (action === 'create' || action === 'createSolo') {
            const existing = mine(actor.subject)
            if (existing && !existing.match?.isFinished()) return { room: project(existing, actor) }
            return createAdmission(actor, setup(input.setup), action === 'createSolo', existing)
        }
        if (action === 'join') {
            if (typeof input.invite !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(input.invite)) fail('ROOM_NOT_FOUND')
            const key = digest(input.invite)
            const room = [...rooms.values()].find(r => r.inviteDigest === key && r.inviteExpiresAt > now())
            if (!room) fail('ROOM_NOT_FOUND')
            return joinAdmission(actor, room)
        }
        // A lost response must not create another rematch. The source pointer
        // is private storage, not a credential; recover only existing membership.
        if (action === 'rematch') {
            if (Object.keys(input).sort().join(',') !== 'action,matchId,revision,roomId' ||
                typeof input.roomId !== 'string' || typeof input.matchId !== 'string' ||
                !Number.isSafeInteger(input.revision)) fail('INVALID_REQUEST')
            const current = mine(actor.subject)
            if (current?.rematchSource?.roomId === input.roomId &&
                current.rematchSource.matchId === input.matchId) return { room: project(current, actor) }
        }
        const room = rooms.get(input.roomId)
        const member = room && findMember(room, actor.subject)
        if (!member) fail('ROOM_NOT_FOUND')
        if (action === 'get') return { room: project(room, actor) }
        if (action === 'history') {
            if (Object.keys(input).sort().join(',') !== 'action,beforeRevision,matchId,roomId') fail('INVALID_REQUEST')
            if (!room.match || input.matchId !== room.match.id) fail('MATCH_UNAVAILABLE')
            return { history: room.match.history(member.id, input.beforeRevision) }
        }
        if (action === 'rematch') {
            if (!room.match?.isFinished() || input.matchId !== room.match.id) fail('MATCH_UNAVAILABLE')
            if (input.revision !== room.revision) fail('STALE_REVISION')
            const lobby = rematchLobby(room)
            if (lobby) return joinAdmission(actor, lobby)
            if (room.host !== actor.subject) fail('FORBIDDEN')
            const config = frozenSetup(room)
            // Reuse the normal admission/start paths. Remaining old members
            // keep their result; each chooses independently whether to join.
            const solo = config.controllers.filter(controller => controller === 'human').length === 1
            return createAdmission(actor, config, solo, room, { roomId: room.id, matchId: room.match.id })
        }
        if (action === 'abandon') {
            if (Object.keys(input).sort().join(',') !== 'action,confirmed,expectedRevision,matchId,revision,roomId' ||
                input.confirmed !== true || !Number.isSafeInteger(input.revision) ||
                !Number.isSafeInteger(input.expectedRevision)) fail('INVALID_REQUEST')
            if (!room.match || room.match.isFinished() || input.matchId !== room.match.id ||
                typeof room.match.abandon !== 'function') fail('MATCH_UNAVAILABLE')
            if (input.revision !== room.revision || input.expectedRevision !== room.match.view(member.id).revision) fail('STALE_REVISION')
            // Never leave an all-bot room running. Otherwise preserve the seat
            // and all engine resources; only effective control changes.
            if (room.seats.some(s => s.subject && s.subject !== actor.subject)) {
                room.match.abandon(member.id, input.expectedRevision)
                member.controller = 'medium'
                room.setup = { ...room.setup, controllers: room.seats.map(s => s.controller) }
            }
            releaseMember(room, actor.subject)
            return { room: null }
        }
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
        if (room.match && (action !== 'leave' || !room.match.isFinished())) fail('MATCH_UNAVAILABLE')
        if (input.revision !== room.revision) fail('STALE_REVISION')
        if (action === 'startMatch') {
            if (room.host !== actor.subject) fail('FORBIDDEN')
            if (!supported(room)) fail('MATCH_UNAVAILABLE')
            if (!readyToStart(room)) fail('NOT_READY')
            // Initialize the real engine before publishing any lobby mutation.
            const match = authority.createOnlineMatch({
                setup: frozenSetup(room), id: random(16), seed: random(32), now,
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
            releaseMember(room, actor.subject)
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
    // Private storage seam. Deliberately not reachable through handle().
    const checkpoint = () => {
        expireFinishedRooms()
        return JSON.parse(JSON.stringify({
        schemaVersion: 1,
        rooms: [...rooms.values()].map(({ match, ...room }) => ({
            ...room, match: match ? match.checkpoint() : null,
        })),
        }))
    }
    function stop() {
        for (const room of rooms.values()) room.match?.stopBots()
    }
    if (restoredCheckpoint !== undefined) {
        const invalid = () => fail('INVALID_CHECKPOINT')
        if (restoredCheckpoint?.schemaVersion !== 1 || !Array.isArray(restoredCheckpoint.rooms) ||
            restoredCheckpoint.rooms.length > 64) invalid()
        const subjects = new Set(), matches = new Set(), rematchSources = new Set()
        for (const raw of JSON.parse(JSON.stringify(restoredCheckpoint.rooms))) {
            if (!raw || typeof raw.id !== 'string' || !raw.id || rooms.has(raw.id) ||
                !Number.isSafeInteger(raw.revision) || raw.revision < 1 ||
                !Number.isSafeInteger(raw.sequence) || raw.sequence < 1 ||
                !Array.isArray(raw.seats) || raw.seats.length < 2 || raw.seats.length > 7 ||
                !Number.isFinite(raw.inviteExpiresAt) || raw.inviteExpiresAt < 0 ||
                (raw.inviteDigest !== null && !/^[0-9a-f]{64}$/.test(raw.inviteDigest))) invalid()
            if (raw.rematchSource !== undefined && (!raw.rematchSource ||
                Object.keys(raw.rematchSource).sort().join(',') !== 'matchId,roomId' ||
                typeof raw.rematchSource.roomId !== 'string' || !raw.rematchSource.roomId || raw.rematchSource.roomId === raw.id ||
                typeof raw.rematchSource.matchId !== 'string' || !raw.rematchSource.matchId)) invalid()
            if (raw.rematchSource && !raw.match) {
                const key = JSON.stringify([raw.rematchSource.roomId, raw.rematchSource.matchId])
                if (rematchSources.has(key)) invalid()
                rematchSources.add(key)
            }
            const config = raw.setup
            if (config?.ruleset !== 'adaptive' || config.positions !== 'random' ||
                !Array.isArray(config.controllers) || config.controllers.length !== raw.seats.length ||
                raw.seats.some((seat, id) => !seat || seat.id !== id ||
                    (seat.controller !== 'human' && !levels.includes(seat.controller)) ||
                    (seat.subject !== null && (seat.controller !== 'human' || typeof seat.subject !== 'string' || !seat.subject ||
                        typeof seat.nickname !== 'string' || !Number.isSafeInteger(seat.joined) || seat.joined < 1 ||
                        subjects.has(seat.subject))) ||
                    typeof seat.ready !== 'boolean')) invalid()
            const members = raw.seats.filter(s => s.subject)
            if (!members.some(s => s.subject === raw.host) ||
                new Set(members.map(s => s.subject)).size !== members.length) invalid()
            for (const member of members) subjects.add(member.subject)
            const { match, ...room } = raw
            if (match) {
                if (!authority?.restoreOnlineMatch || matches.has(match.id) ||
                    raw.inviteDigest !== null || raw.inviteExpiresAt !== 0 ||
                    match.setup?.ruleset !== config.ruleset || match.setup?.positions !== config.positions ||
                    match.setup?.numPlayers !== raw.seats.length ||
                    JSON.stringify(match.setup?.controllers) !== JSON.stringify(raw.seats.map(s => s.controller))) invalid()
                room.match = authority.restoreOnlineMatch(match, { now })
                if (raw.seats.some(s => s.controller === 'human' && !s.subject &&
                    (!room.match.isFinished() || typeof s.nickname !== 'string' || !s.nickname))) invalid()
                matches.add(match.id)
            }
            rooms.set(room.id, room)
        }
        // Start timers only after *all* stored rooms validate and expire.
        expireFinishedRooms()
        for (const room of rooms.values()) room.match?.startBots()
    }
    // Process-local owner only. A durable repository still needs a transaction
    // boundary before publication; checkpoints alone do not provide durability.
    return { handle, checkpoint, stop }
}

module.exports = {
    createPrivateRooms: (options = {}) => createPrivateRooms({
        random: size => randomBytes(size).toString('base64url'),
        digest: value => createHash('sha256').update(value).digest('hex'),
        ...options,
    }),
}
