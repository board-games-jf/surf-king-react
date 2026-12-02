const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const { createPrivateRooms } = require('../src/server/privateRooms.cjs')
const { createPrivateRoomGateway } = require('../src/server/privateRoomGateway.cjs')

const host = { subject: 'verified-host', nickname: 'Wave' }
const guest = { subject: 'verified-guest', nickname: 'Foam' }
const stranger = { subject: 'verified-stranger', nickname: 'Other' }
const setup = { ruleset: 'adaptive', positions: 'random', numPlayers: 3, controllers: ['human', 'human', 'easy'] }
const reject = (fn, roomCode) => assert.throws(fn, { roomCode })
const command = (room, action, values = {}) => ({ action, roomId: room.id, revision: room.revision, ...values })

test('authenticated private rooms, ready, stale revisions, host succession and empty closure', () => {
    const service = createPrivateRooms()
    const { room, invite } = service.handle(host, { action: 'create', setup })
    assert.equal(invite.length, 43)
    assert.equal(room.viewerSeat, 0)
    assert.equal(room.hostSeat, 0)
    assert.equal(room.canStart, false)
    assert.deepEqual(service.handle(stranger, { action: 'mine' }), { room: null })
    reject(() => service.handle(stranger, command(room, 'get')), 'ROOM_NOT_FOUND')
    reject(() => service.handle(null, { action: 'mine' }), 'UNAUTHENTICATED')
    assert.ok(!JSON.stringify(room).includes(host.subject))
    assert.ok(!JSON.stringify(room).includes(invite))
    const joined = service.handle(guest, { action: 'join', invite }).room
    assert.equal(joined.viewerSeat, 1)
    assert.equal(joined.revision, 2)
    assert.deepEqual(service.handle(guest, { action: 'join', invite }).room, joined)
    assert.equal(service.handle(host, { action: 'create', setup }).room.id, room.id)
    reject(() => service.handle(stranger, { action: 'join', invite }), 'ROOM_FULL')
    reject(() => service.handle(guest, command(joined, 'setController', { seat: 2, controller: 'hard' })), 'FORBIDDEN')
    reject(() => service.handle(host, command(room, 'ready', { ready: true })), 'STALE_REVISION')
    const ready = service.handle(guest, command(joined, 'ready', { ready: true })).room
    assert.equal(ready.seats[1].ready, true)
    assert.deepEqual(service.handle(host, command(ready, 'leave')), { room: null })
    const successor = service.handle(guest, { action: 'mine' }).room
    assert.equal(successor.hostSeat, 1)
    assert.equal(successor.inviteExpiresAt, 0)
    reject(() => service.handle(host, command(successor, 'get')), 'ROOM_NOT_FOUND')
    reject(() => service.handle(host, { action: 'join', invite }), 'ROOM_NOT_FOUND')
    assert.deepEqual(service.handle(guest, command(successor, 'leave')), { room: null })
    assert.deepEqual(service.handle(guest, { action: 'mine' }), { room: null })
})

test('setup validation, nickname collisions, host bot configuration and invite expiry/rotation', () => {
    let time = 0
    const service = createPrivateRooms({ now: () => time })
    for (const invalid of [{ ...setup, numPlayers: 8 }, { ...setup, ruleset: 'R1' }, { ...setup, ruleset: 'legacy' }, { ...setup, positions: 'draft' }, { ...setup, controllers: ['easy','human','easy'] }]) {
        reject(() => service.handle(host, { action: 'create', setup: invalid }), 'INVALID_SETUP')
    }
    const created = service.handle(host, { action: 'create', setup })
    reject(() => service.handle({ ...guest, nickname: ' wave ' }, { action: 'join', invite: created.invite }), 'NICKNAME_IN_USE')
    reject(() => service.handle({ ...guest, nickname: 'Player 3 · Easy bot' }, { action: 'join', invite: created.invite }), 'NICKNAME_IN_USE')
    const edited = service.handle(host, command(created.room, 'setController', { seat: 2, controller: 'hard' })).room
    assert.equal(edited.seats[2].controller, 'hard')
    reject(() => service.handle(host, command(edited, 'setController', { seat: 0, controller: 'easy' })), 'INVALID_SETUP')
    const rotated = service.handle(host, command(edited, 'rotateInvite'))
    assert.notEqual(rotated.invite, created.invite)
    reject(() => service.handle(guest, { action: 'join', invite: created.invite }), 'ROOM_NOT_FOUND')
    time += 3600001
    reject(() => service.handle(guest, { action: 'join', invite: rotated.invite }), 'ROOM_NOT_FOUND')
})

test('real loopback HTTP gateway authenticates each request and ignores claimed identities', async t => {
    const tokens = new Map([['host.token', host], ['guest.token', guest], ['stranger.token', stranger]])
    const gateway = createPrivateRoomGateway({ verify: async token => tokens.get(token) })
    const server = http.createServer(gateway)
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
    t.after(() => new Promise(resolve => server.close(resolve)))
    const url = 'http://127.0.0.1:' + server.address().port
    async function request(token, data, headers = {}) {
        // Use raw Node HTTP to exercise exact host/origin restrictions.
        const payload = JSON.stringify(data)
        return new Promise((resolve, reject) => {
            const req = http.request(url, { method: 'POST', headers: {
                host: 'localhost:3002', origin: 'http://localhost:3002', 'content-type': 'application/json',
                'content-length': Buffer.byteLength(payload), authorization: 'Bearer ' + token, ...headers,
            } }, res => {
                let body = ''
                res.on('data', chunk => { body += chunk })
                res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(body), cache: res.headers['cache-control'] }))
            })
            req.on('error', reject)
            req.end(payload)
        })
    }
    const created = await request('host.token', { action: 'create', setup, subject: guest.subject })
    assert.equal(created.status, 200)
    assert.equal(created.cache, 'no-store')
    const { room, invite } = created.data
    assert.equal(room.seats[0].nickname, host.nickname)
    assert.equal((await request('invalid.token', { action: 'mine' })).status, 401)
    assert.equal((await request('stranger.token', { action: 'get', roomId: room.id, subject: host.subject })).status, 404)
    assert.equal((await request('guest.token', { action: 'join', invite }, { origin: 'https://unrelated.test' })).status, 403)
    assert.equal((await request('guest.token', { action: 'join', invite }, { 'x-forwarded-for': '127.0.0.1' })).status, 403)
    const joined = await request('guest.token', { action: 'join', invite })
    assert.equal(joined.status, 200)
    assert.equal(joined.data.room.viewerSeat, 1)
    assert.ok(!JSON.stringify(joined.data).includes(host.subject))
    assert.ok(!JSON.stringify(joined.data).includes(invite))
    assert.equal((await request('guest.token', command(joined.data.room, 'rotateInvite', { subject: host.subject }))).status, 403)
    assert.equal((await request('host.token', command(room, 'ready', { ready: true }))).status, 409)
    const updated = await request('host.token', command(joined.data.room, 'ready', { ready: true }))
    assert.equal(updated.status, 200)
    assert.equal(updated.data.room.seats[0].ready, true)
})

test('history is scoped to authenticated room membership and exact match identity', () => {
    const events = [{ revision: 2, seat: 0, type: 'pass' }]
    const authority = {
        supportsOnlineMatch: () => true,
        createOnlineMatch: ({ id }) => ({
            id, view: seat => ({ id, viewerSeat: seat }), startBots: () => {}, isFinished: () => false, finishedAt: () => null,
            history: (seat, cursor) => ({ matchId: id, revision: 2, ...require('../src/server/publicHistory.cjs').publicHistoryPage(events, cursor, 3) }),
        }),
    }
    const service = createPrivateRooms({ authority })
    const created = service.handle(host, { action: 'create', setup })
    const joined = service.handle(guest, { action: 'join', invite: created.invite }).room
    const ready = service.handle(host, command(joined, 'ready', { ready: true })).room
    const allReady = service.handle(guest, command(ready, 'ready', { ready: true })).room
    const started = service.handle(host, command(allReady, 'startMatch')).room
    const query = { action: 'history', roomId: started.id, matchId: started.match.id, beforeRevision: null }
    assert.deepEqual(service.handle(host, query), service.handle(guest, query))
    assert.deepEqual(service.handle(host, query).history.events, events)
    reject(() => service.handle(stranger, query), 'ROOM_NOT_FOUND')
    reject(() => service.handle(host, { ...query, matchId: 'wrong' }), 'MATCH_UNAVAILABLE')
    reject(() => service.handle(guest, { ...query, seat: 0 }), 'INVALID_REQUEST')
    reject(() => service.handle(guest, { ...query, beforeRevision: '2' }), 'INVALID_REQUEST')
    assert.deepEqual(service.handle(guest, { ...query, beforeRevision: 2 }).history.events, [])
    assert.equal(service.handle(host, { action: 'mine' }).room.revision, started.revision)
})


test('terminal rematch admits only consenting old members and never mutates the previous result', () => {
    let time = 1700000000000
    const savedMatches = []
    const authority = {
        supportsOnlineMatch: () => true,
        createOnlineMatch: ({ id, seed, setup }) => {
            const saved = { id, seed, setup, finished: false }
            savedMatches.push(saved)
            return {
                id, view: seat => ({ id, viewerSeat: seat, result: saved.finished ? 'finished' : 'active' }),
                isFinished: () => saved.finished, finishedAt: () => saved.finished ? time : null,
                startBots: () => {}, stopBots: () => {}, checkpoint: () => saved,
            }
        },
    }
    const service = createPrivateRooms({ now: () => time, authority })
    const created = service.handle(host, { action: 'create', setup })
    const joined = service.handle(guest, { action: 'join', invite: created.invite }).room
    const ready = service.handle(host, command(joined, 'ready', { ready: true })).room
    const both = service.handle(guest, command(ready, 'ready', { ready: true })).room
    const started = service.handle(host, command(both, 'startMatch')).room
    const rematch = command(started, 'rematch', { matchId: started.match.id })
    reject(() => service.handle(host, rematch), 'MATCH_UNAVAILABLE')
    reject(() => service.handle(stranger, rematch), 'ROOM_NOT_FOUND')
    savedMatches[0].finished = true
    reject(() => service.handle(guest, rematch), 'FORBIDDEN')
    reject(() => service.handle(host, { ...rematch, matchId: 'wrong' }), 'MATCH_UNAVAILABLE')
    reject(() => service.handle(host, { ...rematch, revision: rematch.revision - 1 }), 'STALE_REVISION')
    reject(() => service.handle(host, { ...rematch, subject: guest.subject }), 'INVALID_REQUEST')
    const old = service.handle(guest, { action: 'mine' }).room
    assert.equal(old.canRematch, false)
    const next = service.handle(host, rematch)
    assert.notEqual(next.room.id, started.id)
    assert.equal(next.room.rematchLobby, true)
    assert.equal(next.room.match, null)
    assert.equal(next.room.canStart, false)
    assert.deepEqual(next.room.seats.map(s => s.controller), setup.controllers)
    assert.equal(next.room.seats[0].ready, false)
    assert.equal(next.room.seats[1].occupied, false)
    assert.equal(next.invite.length, 43)
    assert.equal(service.handle(host, rematch).room.id, next.room.id)
    assert.equal(service.handle(host, rematch).invite, undefined)
    const retained = service.handle(guest, { action: 'mine' }).room
    assert.deepEqual(retained.match, old.match)
    assert.equal(retained.resultExpiresAt, old.resultExpiresAt)
    assert.equal(retained.rematchAvailable, true)
    assert.equal(retained.canRematch, true)
    assert.equal(retained.hostSeat, 1)
    assert.ok(!JSON.stringify(retained).includes(next.invite))
    assert.ok(!JSON.stringify(retained).includes(next.room.id))
    reject(() => service.handle(guest, rematch), 'STALE_REVISION')
    const joinedNext = service.handle(guest, command(retained, 'rematch', { matchId: retained.match.id })).room
    assert.equal(joinedNext.id, next.room.id)
    assert.equal(joinedNext.canStart, false)
    assert.equal(joinedNext.seats[1].ready, false)
    assert.equal(service.handle(guest, command(retained, 'rematch', { matchId: retained.match.id })).room.id, next.room.id)
    assert.equal(service.checkpoint().rooms.length, 1)
    reject(() => service.handle(stranger, rematch), 'ROOM_NOT_FOUND')
    const readyNext = service.handle(host, command(joinedNext, 'ready', { ready: true })).room
    const bothNext = service.handle(guest, command(readyNext, 'ready', { ready: true })).room
    const restarted = service.handle(host, command(bothNext, 'startMatch')).room
    assert.notEqual(restarted.match.id, started.match.id)
    assert.notEqual(savedMatches[0].seed, savedMatches[1].seed)
    assert.equal(savedMatches[0].finished, true)
    assert.equal(savedMatches[1].finished, false)
})

test('solo rematch immediately starts a fresh engine and lost response retry does not restart it', () => {
    const matches = []
    const authority = {
        supportsOnlineMatch: () => true,
        createOnlineMatch: ({ id, seed, setup }) => {
            const record = { id, seed, setup, done: false }
            matches.push(record)
            return { id, view: seat => ({ id, viewerSeat: seat }), isFinished: () => record.done,
                finishedAt: () => record.done ? 1000 : null, startBots: () => {}, stopBots: () => {} }
        },
    }
    const service = createPrivateRooms({ authority, now: () => 1000 })
    const first = service.handle(host, { action: 'createSolo', setup: { ...setup, controllers: ['human','easy','hard'] } }).room
    matches[0].done = true
    const request = command(first, 'rematch', { matchId: first.match.id })
    const next = service.handle(host, request).room
    assert.notEqual(next.id, first.id)
    assert.notEqual(next.match.id, first.match.id)
    assert.deepEqual(next.seats.map(s => s.controller), ['human','easy','hard'])
    assert.equal(next.rematchLobby, false)
    assert.deepEqual(service.handle(host, request).room, next)
    assert.equal(matches.length, 2)
})
