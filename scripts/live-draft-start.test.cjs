const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const authority = require('../node_modules/.cache/surf-king-online-engine/authority.cjs')
const { createPrivateRooms } = require('../src/server/privateRooms.cjs')
const { createPrivateRoomGateway } = require('../src/server/privateRoomGateway.cjs')

test('two authenticated HTTP clients start and complete the actual Strategic Draft engine', async t => {
    const users = [
        { subject: 'internal-host-subject', nickname: 'Wave' },
        { subject: 'internal-friend-subject', nickname: 'Foam' },
        { subject: 'internal-outsider-subject', nickname: 'Other' },
    ]
    const gateway = createPrivateRoomGateway({
        service: createPrivateRooms({ authority }),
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
    const setup = { ruleset: 'adaptive', positions: 'draft', numPlayers: 2, controllers: ['human','human'] }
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
    assert.deepEqual(hostMatch.state, guestMatch.state)
    for (const result of [started.body, friend]) {
        assert.doesNotMatch(JSON.stringify(result), /"deck"|"cards"|"plugins"|"log"|"subject"|internal-.*-subject/)
    }
    const actor = hostMatch.currentPlayer
    const target = hostMatch.state.G.draft.available[0]
    const move = {
        action: 'matchCommand', roomId: room.id, matchId: hostMatch.id,
        protocolVersion: 1, commandId: 'draft-command-00001', expectedRevision: hostMatch.revision,
        intent: { type: 'chooseStart', args: [target] },
    }
    assert.equal((await request(1 - actor, { ...move, playerID: actor })).status, 403)
    assert.equal((await request(actor, { ...move, intent: { type: 'chooseStart', args: [-1] } })).status, 400)
    assert.equal((await request(actor, { ...move, expectedRevision: hostMatch.revision + 1 })).status, 409)
    const accepted = await request(actor, move)
    assert.equal(accepted.status, 200)
    assert.equal(accepted.body.room.match.stage, 'gameplay')
    assert.ok(accepted.body.room.match.state.G.players[actor].hand)
    assert.equal(accepted.body.room.match.state.G.players[1 - actor].hand, undefined)
    assert.ok(accepted.body.room.match.revision > hostMatch.revision)
    assert.deepEqual((await request(actor, move)).body, accepted.body)
    assert.equal((await request(actor, { ...move, intent: { type: 'chooseStart', args: [target + 1] } })).status, 409)
    const observed = (await request(1 - actor, { action: 'mine' })).body.room.match
    assert.equal(observed.revision, accepted.body.room.match.revision)
    assert.equal(observed.stage, 'gameplay')
    const active = observed.currentPlayer
    const activeView = (await request(active, { action: 'mine' })).body.room.match
    const inactiveView = (await request(1 - active, { action: 'mine' })).body.room.match
    assert.deepEqual(inactiveView.legalIntents, [])
    assert.equal(inactiveView.state.G.players[active].hand, undefined)
    assert.equal(activeView.state.G.deck, undefined)
    assert.equal(activeView.state.G.deckCount, inactiveView.state.G.deckCount)
    const intent = activeView.legalIntents.find(choice => choice.type === 'quickManeuver')
    assert.ok(intent)
    const played = await request(active, {
        action: 'matchCommand', roomId: room.id, matchId: activeView.id, protocolVersion: 1,
        commandId: 'normal-command-00001', expectedRevision: activeView.revision, intent,
    })
    assert.equal(played.status, 200)
    const next = (await request(1 - active, { action: 'mine' })).body.room.match
    assert.equal(next.revision, played.body.room.match.revision)
    assert.ok(next.revision > activeView.revision)
    assert.equal(next.currentPlayer, 1 - active)
    assert.equal(next.state.G.players[active].cellPosition, played.body.room.match.state.G.players[active].cellPosition)
    assert.equal(next.state.G.players[active].hand, undefined)
    assert.ok(next.state.G.players[1 - active].hand)
})
