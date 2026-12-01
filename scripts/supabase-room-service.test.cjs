const test = require('node:test')
const assert = require('node:assert/strict')
const tls = require('node:tls')
const { postgresOptions, createPostgresRoomService } = require('../src/server/supabaseRoomService.cjs')
const project = 'https://testproject.supabase.co'
const base = {
    SURF_KING_DB_HOST: 'db.testproject.supabase.co',
    SURF_KING_DB_USER: 'surf_king_app',
    SURF_KING_DB_PASSWORD: 'fixture-only',
    SURF_KING_DB_CA_FILE: '/fixture/ca.pem',
}
const read = () => tls.rootCertificates[0]

test('dedicated connection enforces TLS, project identity and copied pooler host', () => {
    const direct = postgresOptions(base, project, read)
    assert.equal(direct.port, 5432)
    assert.equal(direct.username, 'surf_king_app')
    assert.equal(direct.ssl.rejectUnauthorized, true)
    assert.equal(direct.ssl.servername, base.SURF_KING_DB_HOST)
    assert.equal(direct.prepare, false)
    const pooled = postgresOptions({ ...base, SURF_KING_DB_HOST: 'aws-0-eu-west-3.pooler.supabase.com',
        SURF_KING_DB_USER: 'surf_king_app.testproject' }, project, read)
    assert.equal(pooled.ssl.servername, pooled.host)
    assert.equal(pooled.username, 'surf_king_app.testproject')
    for (const invalid of [
        { ...base, SURF_KING_DB_USER: 'postgres' },
        { ...base, SURF_KING_DB_HOST: 'db.otherproject.supabase.co' },
        { ...base, SURF_KING_DB_HOST: '127.0.0.1' },
        { ...base, SURF_KING_DB_HOST: 'aws-0-eu-west-3.pooler.supabase.com', SURF_KING_DB_USER: 'surf_king_app.otherproject' },
        { ...base, SURF_KING_DB_CA_FILE: '' },
        { ...base, SURF_KING_DB_PASSWORD: '' },
    ]) assert.throws(() => postgresOptions(invalid, project, read), { message: 'Invalid private database configuration' })
    assert.throws(() => postgresOptions(base, project, () => { throw Error('private file path') }),
        { message: 'Invalid private database configuration' })
})

test('failed database startup cannot switch to a fresh in-memory universe', async () => {
    let calls = 0, closed = false
    const service = createPostgresRoomService({
        sql: { async unsafe() { calls++; throw Error('private driver diagnostic') }, async end() { closed = true } },
        authority: {},
    })
    try {
        await assert.rejects(service.start(), { roomCode: 'TEMPORARY_UNAVAILABLE', message: 'Online storage unavailable' })
        await assert.rejects(service.handle({ subject: 'verified', nickname: 'Wave' }, { action: 'mine' }),
            { roomCode: 'TEMPORARY_UNAVAILABLE' })
        assert.equal(calls, 1)
    } finally { await service.stop() }
    assert.equal(closed, true)
})
