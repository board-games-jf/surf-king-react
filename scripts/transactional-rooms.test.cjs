const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const authority = require('../node_modules/.cache/surf-king-online-engine/authority.cjs')
const { createPostgresCheckpointRepository } = require('../src/server/postgresCheckpointRepository.cjs')
const { createTransactionalRooms } = require('../src/server/transactionalRooms.cjs')
const { createPrivateRoomGateway } = require('../src/server/privateRoomGateway.cjs')

const host = { subject: 'internal-host', nickname: 'Wave' }
const guest = { subject: 'internal-guest', nickname: 'Foam' }
const stranger = { subject: 'internal-outsider', nickname: 'Other' }
const config = { ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'] }
const empty = () => ({ schemaVersion: 1, rooms: [] })
const unavailable = () => Object.assign(new Error('STORAGE_UNAVAILABLE'), { roomCode: 'TEMPORARY_UNAVAILABLE' })
const copy = value => JSON.parse(JSON.stringify(value))

function storage() {
    let row = { generation: 0, checkpoint: empty() }
    const store = {
        hook: null, fail: null, writes: 0,
        async load() { return copy(row) },
        async compareAndSwap(expected, checkpoint) {
            if (store.hook) await store.hook()
            if (store.fail === 'conflict') { store.fail = null; return false }
            if (store.fail === 'before') { store.fail = null; throw unavailable() }
            if (expected !== row.generation) return false
            row = { generation: expected + 1, checkpoint: copy(checkpoint) }
            store.writes++
            if (store.fail === 'after') { store.fail = null; throw unavailable() }
            return true
        },
    }
    return store
}
function service(repository, now = Date.now) {
    const timers = []
    const rooms = createTransactionalRooms({ repository, authority, now,
        schedule: callback => { timers.push(callback) }, cancel: () => {} })
    return { rooms, timers }
}
async function match(rooms) {
    const created = await rooms.handle(host, { action: 'create', setup: config })
    const joined = (await rooms.handle(guest, { action: 'join', invite: created.invite })).room
    const ready = (await rooms.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true })).room
    const both = (await rooms.handle(guest, { action: 'ready', roomId: ready.id, revision: ready.revision, ready: true })).room
    return (await rooms.handle(host, { action: 'startMatch', roomId: both.id, revision: both.revision })).room
}
function move(room, id = 'durable-command-00001') {
    return { action: 'matchCommand', roomId: room.id, matchId: room.match.id,
        protocolVersion: 1, commandId: id, expectedRevision: room.match.revision,
        intent: room.match.legalIntents.find(choice => choice.type === 'quickManeuver') }
}

test('SQL adapter uses parameterized revision CAS; absent row and uncertain errors fail closed', async () => {
    const calls = []
    let rows = [{ generation: '0', checkpoint: empty() }]
    let error = false
    const repository = createPostgresCheckpointRepository({ query: async (sql, params) => {
        calls.push({ sql, params })
        if (error) throw Error('private connection diagnostic')
        return { rows }
    } })
    assert.deepEqual(await repository.load(), { generation: 0, checkpoint: empty() })
    rows = [{ generation: '1' }]
    assert.equal(await repository.compareAndSwap(0, empty()), true)
    assert.match(calls[1].sql, /WHERE singleton = true AND generation = \$1::bigint RETURNING generation/)
    assert.match(calls[1].sql, /checkpoint = \$2::text::jsonb/)
    assert.deepEqual(calls[1].params, [0, JSON.stringify(empty())])
    rows = []
    assert.equal(await repository.compareAndSwap(0, empty()), false)
    await assert.rejects(repository.load(), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    error = true
    await assert.rejects(repository.compareAndSwap(1, empty()), { message: 'STORAGE_UNAVAILABLE', roomCode: 'TEMPORARY_UNAVAILABLE' })
    const count = calls.length
    await assert.rejects(repository.compareAndSwap(-1, empty()), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    await assert.rejects(repository.compareAndSwap(0, { schemaVersion: 99, rooms: [] }), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    assert.equal(calls.length, count)
})

test('HTTP waits for committed room state and never acknowledges a failed write', async t => {
    const repository = storage()
    const { rooms } = service(repository)
    const gateway = createPrivateRoomGateway({ service: rooms, verify: async token => token === 'host.token' ? host : null })
    const server = http.createServer(gateway)
    await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolve)
    })
    t.after(async () => { await rooms.stop(); await new Promise(resolve => server.close(resolve)) })
    const request = data => new Promise((resolve, reject) => {
        const payload = JSON.stringify(data)
        const req = http.request('http://127.0.0.1:' + server.address().port, { method: 'POST', headers: {
            host: 'localhost:3002', origin: 'http://localhost:3002', authorization: 'Bearer host.token',
            'content-type': 'application/json', 'content-length': Buffer.byteLength(payload),
        } }, res => {
            let raw = ''
            res.on('data', chunk => { raw += chunk })
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(raw) }))
        })
        req.on('error', reject)
        req.end(payload)
    })
    repository.fail = 'before'
    assert.equal((await request({ action: 'create', setup: config })).status, 503)
    assert.equal((await repository.load()).generation, 0)
    assert.equal((await request({ action: 'mine' })).data.room, null)
    let entered, release
    const started = new Promise(resolve => { entered = resolve })
    const gate = new Promise(resolve => { release = resolve })
    repository.hook = async () => { entered(); await gate }
    let acknowledged = false
    const response = request({ action: 'create', setup: config }).then(result => { acknowledged = true; return result })
    await started
    try {
        assert.equal(acknowledged, false)
        assert.equal((await repository.load()).generation, 0)
    } finally { release() }
    const created = await response
    repository.hook = null
    assert.equal(created.status, 200)
    assert.equal((await repository.load()).generation, 1)
    assert.ok(!JSON.stringify(await repository.load()).includes(created.data.invite))
    assert.ok(!JSON.stringify(created.data.room).includes(host.subject))
    const writes = repository.writes
    assert.equal((await request({ action: 'mine' })).data.room.id, created.data.room.id)
    assert.equal(repository.writes, writes)
})

test('actual engine receipt survives uncertain commit and restart; stale writes never publish', async () => {
    const repository = storage()
    const { rooms } = service(repository)
    const initial = await match(rooms)
    const actor = initial.match.currentPlayer === 0 ? host : guest
    const view = (await rooms.handle(actor, { action: 'mine' })).room
    const command = move(view)
    const before = await repository.load()
    repository.fail = 'conflict'
    await assert.rejects(rooms.handle(actor, command), { roomCode: 'STALE_REVISION' })
    assert.deepEqual(await repository.load(), before)
    repository.fail = 'after'
    await assert.rejects(rooms.handle(actor, command), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    const committed = await repository.load()
    assert.equal(committed.generation, before.generation + 1)
    await rooms.stop()
    const restarted = service(repository).rooms
    await restarted.start()
    try {
        const replay = await restarted.handle(actor, command)
        assert.ok(replay.room.match.revision > view.match.revision)
        assert.equal((await repository.load()).generation, committed.generation)
        assert.deepEqual(await restarted.handle(stranger, { action: 'mine' }), { room: null })
        await assert.rejects(restarted.handle(stranger, { action: 'get', roomId: view.id }), { roomCode: 'ROOM_NOT_FOUND' })
        assert.equal(replay.room.match.state.G.players[1 - view.viewerSeat].hand, undefined)
    } finally { await restarted.stop() }
})

test('durable candidate bot callback is armed only after commit and re-created after restart', async () => {
    const repository = storage()
    const first = service(repository)
    const solo = (await first.rooms.handle(host, { action: 'createSolo',
        setup: { ...config, controllers: ['human','hard'] } })).room
    if (solo.match.currentPlayer === 0) await first.rooms.handle(host, move(solo))
    assert.equal(first.timers.length, 1)
    const before = await repository.load()
    const stale = first.timers.shift()
    await first.rooms.stop()
    await stale()
    assert.deepEqual(await repository.load(), before)
    const restarted = service(repository)
    await restarted.rooms.start()
    assert.equal(restarted.timers.length, 1)
    const ticket = restarted.timers.shift()
    try {
        await ticket()
        const committed = await repository.load()
        assert.equal(committed.generation, before.generation + 1)
        assert.ok(committed.checkpoint.rooms[0].match.record.state._stateID >
            before.checkpoint.rooms[0].match.record.state._stateID)
        await ticket()
        assert.deepEqual(await repository.load(), committed)
        const observed = (await restarted.rooms.handle(host, { action: 'mine' })).room
        assert.equal(observed.match.state.G.players[1].hand, undefined)
    } finally { await restarted.rooms.stop() }
})

// Construct a trusted near-finish fixture exactly as the narrow-mask engine
// regression does, then execute a real legal beach-arrival command.
test('finished room departure is durable, private, and frees players to create again', async () => {
    const repository = storage()
    const first = service(repository)
    const initial = await match(first.rooms)
    const active = initial.match.currentPlayer === 0 ? host : guest
    const stored = await repository.load()
    stored.checkpoint.rooms[0].match.record.state.G.players[initial.match.currentPlayer].cellPosition = 43
    assert.equal(await repository.compareAndSwap(stored.generation, stored.checkpoint), true)
    const ready = (await first.rooms.handle(active, { action: 'mine' })).room
    const intent = ready.match.legalIntents.find(choice => choice.type === 'quickManeuver' && choice.args[0] === 50)
    assert.ok(intent)
    const finished = (await first.rooms.handle(active, { ...move(ready), intent })).room
    assert.equal(finished.canLeave, true)
    assert.equal(finished.match.state.G.winner, initial.match.currentPlayer)
    const snapshot = await repository.load()
    await first.rooms.stop()
    // No browser presence is needed: the same identity recovers the match.
    const restarted = service(repository).rooms
    await restarted.start()
    try {
        const recovered = (await restarted.handle(host, { action: 'mine' })).room
        assert.equal(recovered.match.id, finished.match.id)
        assert.deepEqual(await repository.load(), snapshot)
        const leave = { action: 'leave', roomId: recovered.id, revision: recovered.revision }
        await assert.rejects(restarted.handle(stranger, leave), { roomCode: 'ROOM_NOT_FOUND' })
        await assert.rejects(restarted.handle(host, { ...leave, revision: 0 }), { roomCode: 'STALE_REVISION' })
        repository.fail = 'before'
        await assert.rejects(restarted.handle(host, leave), { roomCode: 'TEMPORARY_UNAVAILABLE' })
        assert.deepEqual(await repository.load(), snapshot)
        assert.deepEqual(await restarted.handle(host, leave), { room: null })
        assert.deepEqual(await restarted.handle(host, { action: 'mine' }), { room: null })
        await assert.rejects(restarted.handle(host, leave), { roomCode: 'ROOM_NOT_FOUND' })
        const remaining = (await restarted.handle(guest, { action: 'mine' })).room
        assert.equal(remaining.hostSeat, 1)
        assert.equal(remaining.seats[0].occupied, false)
        assert.equal(remaining.seats[0].nickname, host.nickname)
        assert.equal(remaining.match.id, finished.match.id)
        assert.equal(remaining.match.state.G.winner, finished.match.state.G.winner)
        assert.equal(remaining.match.state.G.players[0].hand, undefined)
        const created = await restarted.handle(host, { action: 'create', setup: config })
        const replacement = created.room
        assert.notEqual(replacement.id, recovered.id)
        await restarted.handle(guest, { action: 'leave', roomId: remaining.id, revision: remaining.revision })
        assert.deepEqual(await restarted.handle(guest, { action: 'mine' }), { room: null })
        assert.deepEqual((await repository.load()).checkpoint.rooms.map(room => room.id), [replacement.id])
        const joined = (await restarted.handle(guest, { action: 'join', invite: created.invite })).room
        assert.equal(joined.id, replacement.id)
        assert.equal(joined.viewerSeat, 1)
    } finally { await restarted.stop() }
})

test('a finished solo room with bots is removed only on explicit final human departure', async () => {
    const repository = storage()
    const first = service(repository)
    const solo = (await first.rooms.handle(host, { action: 'createSolo', setup: { ...config, controllers: ['human','hard'] } })).room
    assert.equal(solo.canLeave, false)
    await assert.rejects(first.rooms.handle(host, { action: 'leave', roomId: solo.id, revision: solo.revision }), { roomCode: 'MATCH_UNAVAILABLE' })
    await first.rooms.stop()
    // Trusted terminal checkpoint fixture for the membership/storage boundary;
    // this is not evidence of engine victory rules (covered by the engine tests).
    const stored = await repository.load()
    stored.checkpoint.rooms[0].match.record.state.G.winner = 1
    stored.checkpoint.rooms[0].match.record.state.G.winnerReason = 'beach'
    stored.checkpoint.rooms[0].match.record.state.ctx.gameover = { winner: 1 }
    assert.equal(await repository.compareAndSwap(stored.generation, stored.checkpoint), true)
    const restarted = service(repository)
    await restarted.rooms.start()
    try {
        const recovered = (await restarted.rooms.handle(host, { action: 'mine' })).room
        assert.equal(recovered.id, solo.id)
        assert.equal(recovered.match.id, solo.match.id)
        assert.equal(recovered.canLeave, true)
        assert.equal(restarted.timers.length, 0)
        assert.deepEqual(await restarted.rooms.handle(host, { action: 'leave', roomId: recovered.id, revision: recovered.revision }), { room: null })
        assert.deepEqual((await repository.load()).checkpoint, empty())
    } finally { await restarted.rooms.stop() }
    const after = service(repository)
    await after.rooms.start()
    try {
        assert.deepEqual(await after.rooms.handle(host, { action: 'mine' }), { room: null })
        const next = (await after.rooms.handle(host, { action: 'createSolo', setup: { ...config, controllers: ['human','easy'] } })).room
        assert.notEqual(next.id, solo.id)
        assert.notEqual(next.match.id, solo.match.id)
    } finally { await after.rooms.stop() }
})

test('terminal membership never blocks fresh create, join or solo admission after restart', async () => {
    const repository = storage()
    const first = service(repository)
    const original = await match(first.rooms)
    const target = await first.rooms.handle(stranger, { action: 'create', setup: config })
    await assert.rejects(first.rooms.handle(host, { action: 'join', invite: target.invite }), { roomCode: 'ALREADY_IN_ROOM' })
    assert.equal((await first.rooms.handle(host, { action: 'create', setup: config })).room.id, original.id)
    const actor = original.match.currentPlayer === 0 ? host : guest
    const stored = await repository.load()
    stored.checkpoint.rooms.find(room => room.id === original.id).match.record.state.G.players[original.match.currentPlayer].cellPosition = 43
    assert.equal(await repository.compareAndSwap(stored.generation, stored.checkpoint), true)
    const ready = (await first.rooms.handle(actor, { action: 'mine' })).room
    const intent = ready.match.legalIntents.find(choice => choice.type === 'quickManeuver' && choice.args[0] === 50)
    assert.ok(intent)
    const finished = (await first.rooms.handle(actor, { ...move(ready), intent })).room
    assert.equal(finished.canLeave, true)
    await first.rooms.stop()
    const restarted = service(repository).rooms
    await restarted.start()
    try {
        const snapshot = await repository.load()
        assert.equal((await restarted.handle(host, { action: 'mine' })).room.id, original.id)
        await assert.rejects(restarted.handle(host, { action: 'create', setup: { ...config, numPlayers: 10 } }), { roomCode: 'INVALID_SETUP' })
        await assert.rejects(restarted.handle(host, { action: 'join', invite: 'invalid' }), { roomCode: 'ROOM_NOT_FOUND' })
        repository.fail = 'before'
        await assert.rejects(restarted.handle(host, { action: 'create', setup: config }), { roomCode: 'TEMPORARY_UNAVAILABLE' })
        assert.deepEqual(await repository.load(), snapshot)
        const replacement = (await restarted.handle(host, { action: 'create', setup: config })).room
        assert.notEqual(replacement.id, original.id)
        const retained = (await restarted.handle(guest, { action: 'mine' })).room
        assert.equal(retained.match.id, original.match.id)
        assert.equal(retained.hostSeat, 1)
        const joined = (await restarted.handle(guest, { action: 'join', invite: target.invite })).room
        assert.equal(joined.id, target.room.id)
        assert.ok(!(await repository.load()).checkpoint.rooms.some(room => room.id === original.id))
        // A terminal solo checkpoint must likewise allow a fresh solo match.
        await restarted.handle(host, { action: 'leave', roomId: replacement.id, revision: replacement.revision })
        const soloConfig = { ...config, controllers: ['human','easy'] }
        const solo = (await restarted.handle(host, { action: 'createSolo', setup: soloConfig })).room
        const checkpoint = await repository.load()
        const saved = checkpoint.checkpoint.rooms.find(room => room.id === solo.id).match.record.state
        saved.G.winner = 1
        saved.G.winnerReason = 'beach'
        saved.ctx.gameover = { winner: 1 }
        assert.equal(await repository.compareAndSwap(checkpoint.generation, checkpoint.checkpoint), true)
        const next = (await restarted.handle(host, { action: 'createSolo', setup: soloConfig })).room
        assert.notEqual(next.match.id, solo.match.id)
        assert.ok(!(await repository.load()).checkpoint.rooms.some(room => room.id === solo.id))
    } finally { await restarted.stop() }
})


test('finished result expires exactly 24 hours after authoritative completion, including after restart', async () => {
    const repository = storage()
    const ttl = 24 * 60 * 60 * 1000
    let time = 1700000000000
    const clock = () => time
    const first = service(repository, clock)
    const original = await match(first.rooms)
    const liveConfig = { ...config, controllers: ['human','easy'] }
    const live = (await first.rooms.handle(stranger, { action: 'createSolo', setup: liveConfig })).room
    assert.equal(live.resultExpiresAt, null)
    // Use the real engine terminal move, not a browser-supplied timestamp.
    const actor = original.match.currentPlayer === 0 ? host : guest
    const stored = await repository.load()
    stored.checkpoint.rooms.find(room => room.id === original.id).match.record.state.G.players[original.match.currentPlayer].cellPosition = 43
    assert.equal(await repository.compareAndSwap(stored.generation, stored.checkpoint), true)
    time += 60 * 1000
    const completedAt = time
    const ready = (await first.rooms.handle(actor, { action: 'mine' })).room
    const intent = ready.match.legalIntents.find(choice => choice.type === 'quickManeuver' && choice.args[0] === 50)
    assert.ok(intent)
    const finished = (await first.rooms.handle(actor, { ...move(ready), intent })).room
    assert.equal(finished.resultExpiresAt, completedAt + ttl)
    const saved = await repository.load()
    assert.equal(saved.checkpoint.rooms.find(room => room.id === original.id).match.record.finishedAt, completedAt)
    await first.rooms.stop()
    time = completedAt + ttl - 1
    const restarted = service(repository, clock).rooms
    await restarted.start()
    try {
        for (const viewer of [host, guest]) {
            const resumed = (await restarted.handle(viewer, { action: 'mine' })).room
            assert.equal(resumed.id, original.id)
            assert.equal(resumed.resultExpiresAt, completedAt + ttl)
        }
        const history = { action: 'history', roomId: original.id, matchId: original.match.id, beforeRevision: null }
        assert.ok((await restarted.handle(host, history)).history.events.length > 0)
        time++
        await assert.rejects(restarted.handle(host, history), { roomCode: 'ROOM_NOT_FOUND' })
        await assert.rejects(restarted.handle(host, { action: 'get', roomId: original.id }), { roomCode: 'ROOM_NOT_FOUND' })
        assert.deepEqual(await restarted.handle(guest, { action: 'mine' }), { room: null })
        const remaining = (await repository.load()).checkpoint.rooms
        assert.deepEqual(remaining.map(room => room.id), [live.id])
        assert.equal((await restarted.handle(stranger, { action: 'mine' })).room.match.id, live.match.id)
        const replacement = (await restarted.handle(host, { action: 'create', setup: config })).room
        assert.notEqual(replacement.id, original.id)
    } finally { await restarted.stop() }
})

test('legacy completed checkpoints receive one persisted viewing window, never renewed by reads', async () => {
    const repository = storage()
    let time = 1700000000000
    const clock = () => time
    const first = service(repository, clock)
    const solo = (await first.rooms.handle(host, { action: 'createSolo', setup: { ...config, controllers: ['human','easy'] } })).room
    await first.rooms.stop()
    const stored = await repository.load()
    const record = stored.checkpoint.rooms[0].match.record
    record.state.G.winner = 1
    record.state.G.winnerReason = 'beach'
    record.state.ctx.gameover = { winner: 1 }
    delete record.finishedAt
    assert.equal(await repository.compareAndSwap(stored.generation, stored.checkpoint), true)
    const next = service(repository, clock).rooms
    await next.start()
    const expires = time + 24 * 60 * 60 * 1000
    assert.equal((await next.handle(host, { action: 'mine' })).room.resultExpiresAt, expires)
    await next.stop()
    time += 1000
    const resumed = service(repository, clock).rooms
    await resumed.start()
    try {
        const room = (await resumed.handle(host, { action: 'mine' })).room
        assert.equal(room.id, solo.id)
        assert.equal(room.resultExpiresAt, expires)
    } finally { await resumed.stop() }
})


test('rematch membership transfer is atomic across failed and uncertain commits and restart', async () => {
    const repository = storage()
    const first = service(repository)
    const initial = await match(first.rooms)
    const actor = initial.match.currentPlayer === 0 ? host : guest
    const prepared = await repository.load()
    prepared.checkpoint.rooms[0].match.record.state.G.players[initial.match.currentPlayer].cellPosition = 43
    assert.equal(await repository.compareAndSwap(prepared.generation, prepared.checkpoint), true)
    const active = (await first.rooms.handle(actor, { action: 'mine' })).room
    const intent = active.match.legalIntents.find(choice => choice.type === 'quickManeuver' && choice.args[0] === 50)
    assert.ok(intent)
    const finished = (await first.rooms.handle(actor, { ...move(active), intent })).room
    assert.equal(finished.canLeave, true)
    const old = await repository.load()
    const request = { action: 'rematch', roomId: initial.id, matchId: initial.match.id, revision: finished.revision }
    const historyRequest = { action: 'history', roomId: initial.id, matchId: initial.match.id, beforeRevision: null }
    const oldHistory = await first.rooms.handle(guest, historyRequest)
    repository.fail = 'before'
    await assert.rejects(first.rooms.handle(host, request), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    assert.deepEqual(await repository.load(), old)
    repository.fail = 'after'
    await assert.rejects(first.rooms.handle(host, request), { roomCode: 'TEMPORARY_UNAVAILABLE' })
    const transferred = await repository.load()
    assert.equal(transferred.generation, old.generation + 1)
    assert.equal(transferred.checkpoint.rooms.length, 2)
    await first.rooms.stop()
    const restarted = service(repository).rooms
    await restarted.start()
    try {
        const lobby = (await restarted.handle(host, request)).room
        assert.equal(lobby.rematchLobby, true)
        assert.equal(lobby.match, null)
        assert.deepEqual(await repository.load(), transferred)
        const remaining = (await restarted.handle(guest, { action: 'mine' })).room
        assert.equal(remaining.match.id, initial.match.id)
        assert.equal(remaining.rematchAvailable, true)
        assert.deepEqual(await restarted.handle(guest, historyRequest), oldHistory)
        await assert.rejects(restarted.handle(host, historyRequest), { roomCode: 'ROOM_NOT_FOUND' })
        const joined = (await restarted.handle(guest, { ...request, revision: remaining.revision })).room
        assert.equal(joined.id, lobby.id)
        assert.equal((await repository.load()).checkpoint.rooms.length, 1)
        const hostReady = (await restarted.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true })).room
        const bothReady = (await restarted.handle(guest, { action: 'ready', roomId: joined.id, revision: hostReady.revision, ready: true })).room
        const next = (await restarted.handle(host, { action: 'startMatch', roomId: joined.id, revision: bothReady.revision })).room
        assert.notEqual(next.match.id, initial.match.id)
        const nextHistory = await restarted.handle(host, { action: 'history', roomId: next.id, matchId: next.match.id, beforeRevision: null })
        assert.deepEqual(nextHistory.history.events, [])
        const stored = await repository.load()
        assert.notEqual(stored.checkpoint.rooms[0].match.seed, old.checkpoint.rooms[0].match.seed)
        assert.equal(stored.checkpoint.rooms[0].match.record.receipts.length, 0)
    } finally { await restarted.stop() }
})


test('confirmed active abandonment atomically transfers the seat to a Medium bot and revokes access', async () => {
    const repository = storage()
    const first = service(repository)
    const initial = await match(first.rooms)
    const departing = initial.match.currentPlayer === 0 ? host : guest
    const remaining = departing === host ? guest : host
    const mine = (await first.rooms.handle(departing, { action: 'mine' })).room
    const seat = mine.viewerSeat
    const command = { action: 'abandon', roomId: mine.id, matchId: mine.match.id,
        revision: mine.revision, expectedRevision: mine.match.revision, confirmed: true }
    const before = await repository.load()
    try {
        await assert.rejects(first.rooms.handle(stranger, command), { roomCode: 'ROOM_NOT_FOUND' })
        await assert.rejects(first.rooms.handle(departing, { ...command, confirmed: false }), { roomCode: 'INVALID_REQUEST' })
        await assert.rejects(first.rooms.handle(departing, { ...command, seat: 1 - seat }), { roomCode: 'INVALID_REQUEST' })
        await assert.rejects(first.rooms.handle(departing, { ...command, expectedRevision: command.expectedRevision + 1 }), { roomCode: 'STALE_REVISION' })
        await assert.rejects(first.rooms.handle(departing, { action: 'leave', roomId: mine.id, revision: mine.revision }), { roomCode: 'MATCH_UNAVAILABLE' })
        assert.deepEqual(await repository.load(), before)
        repository.fail = 'before'
        await assert.rejects(first.rooms.handle(departing, command), { roomCode: 'TEMPORARY_UNAVAILABLE' })
        assert.deepEqual(await repository.load(), before)
        repository.fail = 'after'
        await assert.rejects(first.rooms.handle(departing, command), { roomCode: 'TEMPORARY_UNAVAILABLE' })
        const committed = await repository.load()
        const raw = committed.checkpoint.rooms[0]
        const previous = before.checkpoint.rooms[0].match.record
        const next = raw.match.record
        assert.equal(committed.generation, before.generation + 1)
        assert.equal(raw.seats[seat].controller, 'medium')
        assert.equal(raw.seats[seat].subject, null)
        assert.equal(raw.host, remaining.subject)
        assert.deepEqual(raw.match.setup.controllers, raw.seats.map(s => s.controller))
        assert.deepEqual(next.state, { ...previous.state, _stateID: previous.state._stateID + 1 })
        assert.equal(next.events.at(-1).type, 'abandon')
        assert.equal(next.events.at(-1).seat, seat)
        assert.equal(next.receipts.length, next.events.length)
        assert.deepEqual(await first.rooms.handle(departing, { action: 'mine' }), { room: null })
        await assert.rejects(first.rooms.handle(departing, command), { roomCode: 'ROOM_NOT_FOUND' })
        await assert.rejects(first.rooms.handle(departing, move(mine)), { roomCode: 'ROOM_NOT_FOUND' })
        await assert.rejects(first.rooms.handle(departing, { action: 'history', roomId: mine.id, matchId: mine.match.id, beforeRevision: null }), { roomCode: 'ROOM_NOT_FOUND' })
    } finally { await first.rooms.stop() }
    const restarted = service(repository)
    await restarted.rooms.start()
    try {
        const current = (await restarted.rooms.handle(remaining, { action: 'mine' })).room
        assert.equal(current.match.id, mine.match.id)
        assert.equal(current.match.botStatus, 'thinking')
        assert.equal(current.match.state.G.players[seat].hand, undefined)
        assert.equal(current.hostSeat, current.viewerSeat)
        const history = (await restarted.rooms.handle(remaining, { action: 'history', roomId: mine.id, matchId: mine.match.id, beforeRevision: null })).history
        assert.equal(history.events.at(-1).type, 'abandon')
        assert.equal(history.events.at(-1).seat, seat)
        assert.ok(!JSON.stringify(history).includes(departing.subject))
        const created = (await restarted.rooms.handle(departing, { action: 'create', setup: config })).room
        assert.notEqual(created.id, mine.id)
        assert.ok(restarted.timers.length > 0)
        await restarted.timers.shift()()
        const after = (await restarted.rooms.handle(remaining, { action: 'mine' })).room
        assert.ok(after.match.revision > current.match.revision)
        const close = { action: 'abandon', roomId: after.id, matchId: after.match.id,
            revision: after.revision, expectedRevision: after.match.revision, confirmed: true }
        assert.deepEqual(await restarted.rooms.handle(remaining, close), { room: null })
        assert.equal((await repository.load()).checkpoint.rooms.some(r => r.id === mine.id), false)
        assert.deepEqual(await restarted.rooms.handle(remaining, { action: 'mine' }), { room: null })
    } finally { await restarted.rooms.stop() }
})

test('confirmed solo abandonment closes the room and stops durable bot progression', async () => {
    const repository = storage()
    const first = service(repository)
    try {
        const room = (await first.rooms.handle(host, { action: 'createSolo',
            setup: { ...config, controllers: ['human', 'medium'] } })).room
        assert.equal(room.canAbandon, true)
        const command = { action: 'abandon', roomId: room.id, matchId: room.match.id,
            revision: room.revision, expectedRevision: room.match.revision, confirmed: true }
        assert.deepEqual(await first.rooms.handle(host, command), { room: null })
        assert.deepEqual((await repository.load()).checkpoint.rooms, [])
        const closed = await repository.load()
        for (const tick of first.timers) await tick()
        assert.deepEqual(await repository.load(), closed)
        assert.notEqual((await first.rooms.handle(host, { action: 'create', setup: config })).room.id, room.id)
    } finally { await first.rooms.stop() }
})
