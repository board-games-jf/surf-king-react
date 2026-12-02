const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const authority = require('../node_modules/.cache/surf-king-online-engine/authority.cjs')
const { createPrivateRooms } = require('../src/server/privateRooms.cjs')
const { createPrivateRoomGateway } = require('../src/server/privateRoomGateway.cjs')

test('two authenticated HTTP clients start and play Dynamic Random', async t => {
    const users = [
        { subject: 'internal-host-subject', nickname: 'Wave' },
        { subject: 'internal-friend-subject', nickname: 'Foam' },
        { subject: 'internal-outsider-subject', nickname: 'Other' },
    ]
    const queuedBots = []
    const gateway = createPrivateRoomGateway({
        service: createPrivateRooms({ authority: {
            ...authority,
            createOnlineMatch: options => authority.createOnlineMatch({ ...options, schedule: callback => { queuedBots.push(callback) } }),
        } }),
        verify: async token => users[Number(token.split('.')[1])],
    })
    const server = http.createServer(gateway)
    await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolve)
    })
    t.after(() => new Promise(resolve => server.close(resolve)))
    const url = 'http://127.0.0.1:' + server.address().port
    const request = (seat, data) => new Promise((resolve, reject) => {
        const payload = JSON.stringify(data)
        const req = http.request(url, { method: 'POST', headers: {
            host: 'localhost:3002', origin: 'http://localhost:3002',
            'content-type': 'application/json', 'content-length': Buffer.byteLength(payload),
            authorization: 'Bearer fixture.' + seat,
        } }, res => {
            let raw = ''
            res.on('data', chunk => { raw += chunk })
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }))
        })
        req.on('error', reject)
        req.end(payload)
    })
    const setup = { ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'] }
    for (const invalid of [{ ...setup, ruleset: 'legacy' }, { ...setup, ruleset: 'R1' }, { ...setup, positions: 'draft' }]) {
        assert.equal((await request(0, { action: 'create', setup: invalid })).status, 400)
    }
    const created = await request(0, { action: 'create', setup })
    assert.equal(created.status, 200)
    const { room, invite } = created.body
    const command = (current, action, extra = {}) => ({ action, roomId: current.id, revision: current.revision, ...extra })
    assert.equal(room.startSupported, true)
    assert.equal(room.canStart, false)
    assert.equal((await request(0, command(room, 'startMatch'))).status, 409)
    const joined = (await request(1, { action: 'join', invite })).body.room
    assert.equal((await request(1, command(joined, 'startMatch'))).status, 403)
    assert.equal((await request(0, command(room, 'startMatch'))).status, 409)
    const hostReady = (await request(0, command(joined, 'ready', { ready: true }))).body.room
    const bothReady = (await request(1, command(hostReady, 'ready', { ready: true }))).body.room
    const start = command(bothReady, 'startMatch')
    const started = await request(0, start)
    assert.equal(started.status, 200)
    assert.ok(started.body.room.match)
    assert.equal(started.body.room.inviteExpiresAt, 0)
    assert.deepEqual((await request(0, start)).body, started.body)
    assert.equal((await request(2, { action: 'join', invite })).status, 404)
    assert.equal((await request(2, { action: 'get', roomId: room.id })).status, 404)
    assert.equal((await request(0, command(started.body.room, 'setController', { seat: 1, controller: 'hard' }))).status, 409)
    const friend = (await request(1, { action: 'mine' })).body.room
    const hostMatch = started.body.room.match
    const guestMatch = friend.match
    assert.equal(hostMatch.id, guestMatch.id)
    assert.equal(hostMatch.revision, guestMatch.revision)
    assert.equal(hostMatch.stage, 'gameplay')
    assert.deepEqual(hostMatch.state.G.cells, guestMatch.state.G.cells)
    assert.equal(hostMatch.state.G.players[1].hand, undefined)
    assert.equal(guestMatch.state.G.players[0].hand, undefined)
    for (const result of [started.body, friend]) {
        assert.doesNotMatch(JSON.stringify(result), /"deck"|"cards"|"plugins"|"log"|"subject"|internal-.*-subject/)
    }
    const active = hostMatch.currentPlayer
    const activeView = (await request(active, { action: 'mine' })).body.room.match
    const inactiveView = (await request(1 - active, { action: 'mine' })).body.room.match
    assert.deepEqual(inactiveView.legalIntents, [])
    assert.equal(inactiveView.state.G.players[active].hand, undefined)
    assert.equal(activeView.state.G.deck, undefined)
    assert.equal(activeView.state.G.deckCount, inactiveView.state.G.deckCount)
    const intent = activeView.legalIntents.find(choice => choice.type === 'quickManeuver')
    assert.ok(intent)
    const move = {
        action: 'matchCommand', roomId: room.id, matchId: activeView.id, protocolVersion: 1,
        commandId: 'normal-command-00001', expectedRevision: activeView.revision, intent,
    }
    assert.equal((await request(1 - active, { ...move, playerID: active })).status, 403)
    assert.equal((await request(active, { ...move, intent: { type: 'chooseStart', args: [1] } })).status, 400)
    assert.equal((await request(active, { ...move, expectedRevision: activeView.revision + 1 })).status, 409)
    const played = await request(active, move)
    assert.equal(played.status, 200)
    assert.deepEqual((await request(active, move)).body, played.body)
    assert.equal((await request(active, { ...move, intent: { type: 'pass', args: [] } })).status, 409)
    const next = (await request(1 - active, { action: 'mine' })).body.room.match
    assert.equal(next.revision, played.body.room.match.revision)
    assert.ok(next.revision > activeView.revision)
    assert.equal(next.currentPlayer, 1 - active)
    assert.equal(next.state.G.players[active].cellPosition, played.body.room.match.state.G.players[active].cellPosition)
    assert.equal(next.state.G.players[active].hand, undefined)
    assert.ok(next.state.G.players[1 - active].hand)

    const historyRequest = { action: 'history', roomId: room.id, matchId: activeView.id, beforeRevision: null }
    const hostHistory = await request(0, historyRequest)
    assert.equal(hostHistory.status, 200)
    assert.deepEqual(await request(1, historyRequest), hostHistory)
    assert.equal((await request(2, historyRequest)).status, 404)
    assert.equal((await request(0, { ...historyRequest, matchId: 'other' })).status, 409)
    assert.equal((await request(0, { ...historyRequest, seat: active })).status, 400)
    assert.equal(hostHistory.body.room, undefined)
    const event = hostHistory.body.history.events[0]
    assert.equal(hostHistory.body.history.events.length, 1)
    assert.equal(event.revision, next.revision)
    assert.equal(event.seat, active)
    assert.equal(event.type, 'quickManeuver')
    const visualFrames = played.body.room.match.visualFrames
    assert.equal(visualFrames.length, 1)
    assert.deepEqual(next.visualFrames, visualFrames)
    assert.equal(visualFrames[0].fromRevision, activeView.revision)
    assert.equal(visualFrames[0].revision, next.revision)
    assert.equal(visualFrames[0].visual.players[active].cellPosition, next.state.G.players[active].cellPosition)
    assert.doesNotMatch(JSON.stringify(visualFrames), /"hand"|"handCount"|"cards"|"deck"|"args"|"commandId"|"seed"|"plugins"|"subject"/)
    assert.ok(event.details.some(detail => detail.kind === 'hex' && detail.id === intent.args[0]))
    assert.doesNotMatch(JSON.stringify(hostHistory), /"hand"|"cards"|"deck"|"args"|"commandId"|"seed"|"plugins"|"subject"/)
    assert.deepEqual((await request(1, { ...historyRequest, beforeRevision: next.revision })).body.history.events, [])

    // The third identity starts a real private solo game. The two existing
    // humans remain in their separate match, and no invitation is produced.
    const soloSetup = { ...setup, controllers: ['human','hard'] }
    assert.equal((await request(2, { action: 'createSolo', setup })).status, 400)
    const solo = await request(2, { action: 'createSolo', setup: soloSetup })
    assert.equal(solo.status, 200)
    assert.equal(solo.body.invite, undefined)
    assert.equal(solo.body.room.inviteExpiresAt, 0)
    assert.equal(solo.body.room.seats[1].controller, 'hard')
    let soloView = solo.body.room.match
    if (soloView.currentPlayer === 0) {
        const human = await request(2, {
            action: 'matchCommand', roomId: solo.body.room.id, matchId: soloView.id, protocolVersion: 1,
            commandId: 'solo-human-command01', expectedRevision: soloView.revision,
            intent: soloView.legalIntents.find(choice => choice.type === 'quickManeuver'),
        })
        assert.equal(human.status, 200)
        soloView = human.body.room.match
    }
    assert.equal(soloView.currentPlayer, 1)
    assert.equal(soloView.botStatus, 'thinking')
    assert.deepEqual(soloView.legalIntents, [])
    assert.equal(soloView.state.G.players[1].hand, undefined)
    assert.equal((await request(2, {
        action: 'matchCommand', roomId: solo.body.room.id, matchId: soloView.id, protocolVersion: 1,
        commandId: 'spoofed-bot-command01', expectedRevision: soloView.revision, intent: { type: 'pass', args: [] }, seat: 1,
    })).status, 403)
    assert.equal(queuedBots.length, 1)
    // Execute the queued server work with no HTTP request or browser action.
    const callback = queuedBots.shift()
    callback()
    callback()
    const advanced = (await request(2, { action: 'mine' })).body.room.match
    assert.ok(advanced.revision > soloView.revision)
    assert.equal(advanced.visualFrames.at(-1).fromRevision, soloView.revision)
    assert.equal(advanced.visualFrames.at(-1).revision, advanced.revision)
    const soloHistory = { action: 'history', roomId: solo.body.room.id, matchId: soloView.id, beforeRevision: null }
    const botHistory = await request(2, soloHistory)
    assert.equal(botHistory.status, 200)
    assert.equal(botHistory.body.history.events.at(-1).seat, 1)
    assert.equal(botHistory.body.history.events.at(-1).revision, advanced.revision)
    assert.equal((await request(0, soloHistory)).status, 404)
    assert.equal(advanced.state.G.players[1].hand, undefined)
    assert.equal((await request(0, { action: 'get', roomId: solo.body.room.id })).status, 404)
})


test('room checkpoint restores membership, invitations and active engine after service reconstruction', () => {
    const host = { subject: 'internal-restart-host', nickname: 'Wave' }
    const guest = { subject: 'internal-restart-guest', nickname: 'Foam' }
    const stranger = { subject: 'internal-restart-outsider', nickname: 'Other' }
    const service = createPrivateRooms({ authority })
    const config = { ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'] }
    const created = service.handle(host, { action: 'create', setup: config })
    const storedLobby = service.checkpoint()
    assert.ok(!JSON.stringify(storedLobby).includes(created.invite))
    service.stop()
    const restored = createPrivateRooms({ authority, restoredCheckpoint: storedLobby })
    assert.deepEqual(restored.handle(host, { action: 'mine' }).room, created.room)
    const joined = restored.handle(guest, { action: 'join', invite: created.invite }).room
    const first = restored.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true }).room
    const ready = restored.handle(guest, { action: 'ready', roomId: joined.id, revision: first.revision, ready: true }).room
    const started = restored.handle(host, { action: 'startMatch', roomId: joined.id, revision: ready.revision }).room
    const active = started.match.currentPlayer === 0 ? host : guest
    const view = restored.handle(active, { action: 'mine' }).room.match
    const move = { action: 'matchCommand', roomId: joined.id, matchId: view.id, protocolVersion: 1,
        commandId: 'restart-http-command01', expectedRevision: view.revision,
        intent: view.legalIntents.find(choice => choice.type === 'quickManeuver') }
    const accepted = restored.handle(active, move)
    const saved = JSON.parse(JSON.stringify(restored.checkpoint()))
    restored.stop()
    const restarted = createPrivateRooms({ authority, restoredCheckpoint: saved })
    assert.deepEqual(restarted.handle(host, { action: 'mine' }), restored.handle(host, { action: 'mine' }))
    assert.deepEqual(restarted.handle(guest, { action: 'mine' }), restored.handle(guest, { action: 'mine' }))
    assert.deepEqual(restarted.handle(active, move), accepted)
    assert.deepEqual(restarted.handle(stranger, { action: 'mine' }), { room: null })
    assert.throws(() => restarted.handle(stranger, { action: 'get', roomId: joined.id }), { roomCode: 'ROOM_NOT_FOUND' })
    assert.throws(() => restarted.handle(host, { action: 'checkpoint' }), { roomCode: 'ROOM_NOT_FOUND' })
    assert.throws(() => createPrivateRooms({ authority, restoredCheckpoint: { ...saved, schemaVersion: 999 } }), { roomCode: 'INVALID_CHECKPOINT' })
    restarted.stop()
})
