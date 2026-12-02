const test = require('node:test')
const assert = require('node:assert/strict')
const { localRoomConfig } = require('../src/server/localRoomConfig.cjs')
const { checkOnlineStart, requiresDurablePreflight } = require('./check-online-start.cjs')

const env = {
    NODE_ENV: 'development', REACT_APP_ONLINE_ROOMS_PREVIEW: 'true',
    REACT_APP_ONLINE_AUTH_PREVIEW: 'true',
    REACT_APP_SUPABASE_URL: 'https://eamxnvgmdnxsafpnqaiz.supabase.co',
    REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
    SURF_KING_ONLINE_STORAGE: 'postgres',
}

test('local room gate matches explicit or legacy development Auth configuration', () => {
    assert.equal(localRoomConfig(env).project, env.REACT_APP_SUPABASE_URL)
    assert.ok(localRoomConfig({ ...env, REACT_APP_ONLINE_AUTH_ENABLED: 'true', REACT_APP_ONLINE_AUTH_PREVIEW: 'false' }))
    for (const patch of [
        { NODE_ENV: 'production' }, { REACT_APP_ONLINE_ROOMS_PREVIEW: 'false' },
        { REACT_APP_ONLINE_AUTH_ENABLED: 'false' }, { REACT_APP_ONLINE_AUTH_ENABLED: 'invalid' },
        { REACT_APP_ONLINE_AUTH_PREVIEW: 'false' }, { REACT_APP_SUPABASE_URL: 'https://other.supabase.co' },
        { REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fixture' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/' },
    ]) assert.equal(localRoomConfig({ ...env, ...patch }), null)
})

test('durable preflight only reads existing checkpoint and closes its dedicated client', async () => {
    const calls = []
    const result = await checkOnlineStart(env, {
        port: async () => calls.push('port'),
        options: (actual, project) => {
            assert.equal(actual, env)
            assert.equal(project, env.REACT_APP_SUPABASE_URL)
            return 'tls-fixture'
        },
        connect: settings => {
            assert.equal(settings, 'tls-fixture')
            return {
                async unsafe(statement, params, flags) {
                    assert.match(statement, /^SELECT generation, checkpoint FROM surf_king_private\.online_checkpoint WHERE singleton = true$/)
                    assert.deepEqual(params, [])
                    assert.deepEqual(flags, { prepare: false })
                    calls.push('read')
                    return [{ generation: '7', checkpoint: { schemaVersion: 1, rooms: [] } }]
                },
                async end(options) { assert.deepEqual(options, { timeout: 5 }); calls.push('close') },
            }
        },
    })
    assert.equal(result, undefined)
    assert.deepEqual(calls, ['port', 'read', 'close'])
})

test('invalid, memory, hosted and occupied-port configurations never connect', async () => {
    let calls = 0
    const deps = { port: async () => {}, connect: () => { calls++ } }
    for (const patch of [
        { SURF_KING_ONLINE_STORAGE: 'memory' }, { SURF_KING_ONLINE_STORAGE: undefined },
        { REACT_APP_ONLINE_ROOMS_PREVIEW: 'false' }, { SURF_KING_HOSTED_ROOMS: 'true' },
        { REACT_APP_ONLINE_ROOMS_HOSTED: 'true' },
    ]) await assert.rejects(checkOnlineStart({ ...env, ...patch }, deps), /Configure local online/)
    await assert.rejects(checkOnlineStart(env, { ...deps, port: async () => { throw Error('port occupied') } }), /port occupied/)
    assert.equal(calls, 0)
})

test('read failure or missing checkpoint fails closed and redacts private diagnostics', async () => {
    for (const missing of [true, false]) {
        let closed = false
        await assert.rejects(checkOnlineStart(env, {
            port: async () => {}, options: () => ({}),
            connect: () => ({
                async unsafe() { if (missing) return []; throw Error('private password and data') },
                async end() { closed = true },
            }),
        }), { message: 'Durable storage preflight failed; check the dedicated login, trusted CA and existing checkpoint.' })
        assert.equal(closed, true)
    }
})

test('invalid TLS configuration and client close errors fail without revealing secrets', async () => {
    const port = async () => {}
    await assert.rejects(checkOnlineStart(env, { port, options: () => { throw Error('private CA path') } }),
        /Durable storage preflight failed/)
    await assert.rejects(checkOnlineStart(env, {
        port, options: () => ({}), connect: () => ({
            async unsafe() { return [{ generation: '0', checkpoint: { schemaVersion: 1, rooms: [] } }] },
            async end() { throw Error('private client diagnostic') },
        }),
    }), { message: 'Durable storage connection could not close safely.' })
})

test('standard startup skips offline and explicitly memory-only previews', () => {
    assert.equal(requiresDurablePreflight(env), true)
    assert.equal(requiresDurablePreflight({ ...env, REACT_APP_ONLINE_ROOMS_PREVIEW: 'false' }), false)
    assert.equal(requiresDurablePreflight({ ...env, SURF_KING_ONLINE_STORAGE: 'memory' }), false)
    assert.equal(requiresDurablePreflight({}), false)
})
