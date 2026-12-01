// Disposable isolated PostgreSQL only. Never accept a real Supabase URL here.
const test = require('node:test')
const assert = require('node:assert/strict')
const postgres = require('postgres')
const authority = require('../node_modules/.cache/surf-king-online-engine/authority.cjs')
const { createPostgresRoomService } = require('../src/server/supabaseRoomService.cjs')
const port = Number(process.env.SURF_KING_TEST_PG_PORT)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Missing isolated test database port')
const connect = () => postgres({
    host: '127.0.0.1', port, database: 'surf_king_test', username: 'surf_king_app',
    password: 'fixture-only-app', ssl: false, max: 1, prepare: false,
    connect_timeout: 5, onnotice: () => {},
})
const host = { subject: 'private-test-host', nickname: 'Wave' }
const guest = { subject: 'private-test-guest', nickname: 'Foam' }
const stranger = { subject: 'private-test-outsider', nickname: 'Other' }

test('real driver commits match and receipts; separate connection restores private state', async () => {
    const sql = connect()
    const first = createPostgresRoomService({ sql, authority })
    let view, accepted, command, actor
    try {
        await first.start()
        const created = await first.handle(host, { action: 'create', setup: {
            ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'],
        } })
        const joined = (await first.handle(guest, { action: 'join', invite: created.invite })).room
        const ready = (await first.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true })).room
        const both = (await first.handle(guest, { action: 'ready', roomId: ready.id, revision: ready.revision, ready: true })).room
        const started = (await first.handle(host, { action: 'startMatch', roomId: both.id, revision: both.revision })).room
        actor = started.match.currentPlayer === 0 ? host : guest
        view = (await first.handle(actor, { action: 'mine' })).room
        command = { action: 'matchCommand', roomId: view.id, matchId: view.match.id, protocolVersion: 1,
            commandId: 'postgres-recovery-00001', expectedRevision: view.match.revision,
            intent: view.match.legalIntents.find(choice => choice.type === 'quickManeuver') }
        accepted = await first.handle(actor, command)
        assert.ok(accepted.room.match.revision > view.match.revision)
        const rows = await sql.unsafe('SELECT generation, checkpoint FROM surf_king_private.online_checkpoint')
        assert.equal(rows.length, 1)
        assert.equal(typeof rows[0].checkpoint, 'object')
        assert.ok(rows[0].checkpoint.rooms[0].match.record.receipts.length === 1)
        await assert.rejects(sql.unsafe('DELETE FROM surf_king_private.online_checkpoint'), { code: '42501' })
    } finally { await first.stop() }
    const second = createPostgresRoomService({ sql: connect(), authority })
    try {
        await second.start()
        assert.deepEqual(await second.handle(actor, command), accepted)
        assert.deepEqual(await second.handle(actor, { action: 'mine' }), accepted)
        assert.deepEqual(await second.handle(stranger, { action: 'mine' }), { room: null })
        await assert.rejects(second.handle(stranger, { action: 'get', roomId: view.id }), { roomCode: 'ROOM_NOT_FOUND' })
        assert.equal(accepted.room.match.state.G.players[1 - view.viewerSeat].hand, undefined)
    } finally { await second.stop() }
})
