const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { hostedConfig, createHostedServer } = require('../src/server/hostedServer.cjs')
const { createIdentityVerifier } = require('../src/server/identityVerifier.cjs')
const env = {
    SURF_KING_HOSTED_ROOMS: 'true', SURF_KING_ONLINE_STORAGE: 'postgres',
    REACT_APP_ONLINE_ROOMS_HOSTED: 'true', REACT_APP_ONLINE_AUTH_ENABLED: 'true',
    REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://surf-king-fixture.onrender.com/',
    REACT_APP_SUPABASE_URL: 'https://fixture.supabase.co',
    REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
}
const config = hostedConfig(env)
async function fixture(t) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'surf-king-hosted-'))
    t.after(() => fs.rm(dir, { recursive: true, force: true }))
    await fs.writeFile(path.join(dir, 'index.html'), '<div id="root"></div>')
    for (const page of ['privacy', 'terms']) {
        await fs.mkdir(path.join(dir, page))
        await fs.copyFile(path.resolve(__dirname, '../public', page, 'index.html'), path.join(dir, page, 'index.html'))
    }
    await fs.copyFile(path.resolve(__dirname, '../public/legal.css'), path.join(dir, 'legal.css'))
    await fs.writeFile(path.join(dir, 'private.html'), '<p>not public</p>')
    await fs.mkdir(path.join(dir, 'static'))
    await fs.writeFile(path.join(dir, 'static/game.js'), 'window.game = true')
    await fs.writeFile(path.join(dir, 'static/game.js.map'), 'private map')
    await fs.writeFile(path.join(dir, '.env'), 'private config')
    await fs.symlink('/etc/passwd', path.join(dir, 'escape.txt'))
    return dir
}
async function listen(app, t) {
    await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve))
    t.after(() => app.stop())
    return (route, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: app.server.address().port, path: route,
            method, headers }, res => {
            let raw = ''
            res.on('data', chunk => { raw += chunk })
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: raw }))
        })
        req.on('error', reject)
        req.end(body)
    })
}
test('hosted activation is opt-in and requires PostgreSQL plus canonical HTTPS', () => {
    assert.equal(hostedConfig({}), null)
    for (const patch of [
        { SURF_KING_ONLINE_STORAGE: 'memory' },
        { REACT_APP_ONLINE_ROOMS_HOSTED: 'false' },
        { REACT_APP_ONLINE_AUTH_ENABLED: 'false' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'http://surf-king-fixture.onrender.com/' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/' },
        ...['http://surfking.com.br/', 'https://www.surfking.com.br/', 'https://surfking.com.br.evil.test/',
            'https://evil-surfking.com.br/', 'https://surfking.com.br/other/', 'https://surfking.com.br/?x=1',
            'https://surfking.com.br/#/online', 'https://surfking.com.br:443/', 'https://surfking.com.br/\n']
            .map(base => ({ REACT_APP_ONLINE_AUTH_REDIRECT_URL: base })),
        { REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fixture' },
    ]) assert.throws(() => hostedConfig({ ...env, ...patch }), { message: 'Invalid hosted room configuration' })
    assert.equal(config.origin, 'https://surf-king-fixture.onrender.com')
    const custom = hostedConfig({ ...env, REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://surfking.com.br/' })
    assert.equal(custom.origin, 'https://surfking.com.br')
    assert.equal(custom.host, 'surfking.com.br')
})
test('real HTTP static service serves build assets, no private paths or API by default', async t => {
    const app = await createHostedServer({ buildDir: await fixture(t) })
    const request = await listen(app, t)
    assert.equal((await request('/healthz')).status, 200)
    const home = await request('/?code=fixture')
    assert.equal(home.body, '<div id="root"></div>')
    assert.equal(home.headers['cache-control'], 'no-store')
    assert.equal((await request('/static/game.js')).headers['content-type'], 'text/javascript; charset=utf-8')
    assert.equal((await request('/static/game.js', { method: 'HEAD' })).body, '')
    for (const route of ['/api/private-rooms', '/games', '/socket.io/', '/static/game.js.map',
        '/.env', '/%2e%2e/package.json', '/escape.txt', '/missing.js']) {
        assert.equal((await request(route)).status, 404, route)
    }
    assert.equal((await request('/api/private-rooms', { method: 'POST' })).status, 404)
})
test('exact public legal URLs serve readable standalone HTML and keep the allowlist closed', async t => {
    const app = await createHostedServer({ buildDir: await fixture(t) })
    const request = await listen(app, t)
    for (const [route, title] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']]) {
        for (const suffix of ['', '/', '?from=branding']) {
            const response = await request(route + suffix)
            assert.equal(response.status, 200)
            assert.equal(response.headers['content-type'], 'text/html; charset=utf-8')
            assert.equal(response.headers['cache-control'], 'no-store')
            assert.ok(response.body.includes('<h1>' + title + '</h1>'))
            assert.ok(response.body.includes('href="/"'))
            assert.ok(response.body.includes('href="/legal.css"'))
            assert.ok(response.body.includes('href="' + route + '" aria-current="page"'))
            assert.ok(response.body.includes('Draft for operator review.'))
            assert.doesNotMatch(response.body, /<script\b|<iframe\b/i)
        }
        const head = await request(route, { method: 'HEAD' })
        assert.equal(head.status, 200)
        assert.equal(head.body, '')
        assert.equal((await request(route, { method: 'POST' })).status, 404)
    }
    assert.equal((await request('/legal.css')).headers['content-type'], 'text/css; charset=utf-8')
    for (const route of ['/private.html', '/privacy/index.html', '/terms/index.html',
        '/%70rivacy', '/privacy/missing', '/privacy%2findex.html', '/terms/../private.html', '/api/privacy']) {
        assert.equal((await request(route)).status, 404, route)
    }
})

for (const host of ['surf-king-fixture.onrender.com', 'surfking.com.br']) test(`hosted API requires approved origin, proxy HTTPS and verified identity (${host})`, async t => {
    const config = hostedConfig({ ...env, REACT_APP_ONLINE_AUTH_REDIRECT_URL: `https://${host}/` })
    let calls = 0, stopped = false, started = false
    const service = { async start() { started = true }, async stop() { stopped = true },
        async handle(actor, input) { calls++; assert.equal(actor.subject, 'verified'); assert.equal(input.action, 'mine'); return { room: null } } }
    const app = await createHostedServer({ buildDir: await fixture(t), config, service,
        verify: async token => token === 'valid.token' ? { subject: 'verified', nickname: 'Wave' } : null })
    assert.equal(started, true)
    const request = await listen(app, t)
    const body = JSON.stringify({ action: 'mine' })
    const headers = { host: config.host, origin: config.origin, 'x-forwarded-proto': 'https',
        'content-type': 'application/json', 'content-length': Buffer.byteLength(body), authorization: 'Bearer valid.token' }
    for (const patch of [{ origin: 'https://other.test' }, { host: 'other.test' },
        { 'x-forwarded-proto': 'http' }, { 'x-forwarded-host': 'other.test' },
        { host: 'www.surfking.com.br' }, { origin: 'https://www.surfking.com.br' }]) {
        assert.equal((await request('/api/private-rooms', { method: 'POST', headers: { ...headers, ...patch }, body })).status, 403)
    }
    assert.equal((await request('/api/private-rooms', { method: 'POST', headers: { ...headers, authorization: 'Bearer bad.token' }, body })).status, 401)
    assert.equal(calls, 0)
    const result = await request('/api/private-rooms', { method: 'POST', headers, body })
    assert.equal(result.status, 200)
    assert.deepEqual(JSON.parse(result.body), { room: null })
    assert.equal(result.headers['cache-control'], 'no-store')
    assert.equal(result.headers['access-control-allow-origin'], undefined)
    assert.equal(calls, 1)
    await app.stop()
    assert.equal(stopped, true)
})
test('durable startup failure prevents creating a serving listener', async t => {
    let stopped = false
    await assert.rejects(createHostedServer({ buildDir: await fixture(t), config,
        service: { async start() { throw Error('private storage diagnostic') }, async stop() { stopped = true } },
        verify: async () => null }), { message: 'Hosted storage unavailable' })
    assert.equal(stopped, true)
})
test('shared provider verifier uses verified subject, not editable metadata', async () => {
    const verify = createIdentityVerifier('https://fixture.supabase.co', 'sb_publishable_fixture', () => ({
        auth: { async getUser(token) {
            if (token !== 'valid') return { error: { status: 401 } }
            return { data: { user: { id: 'verified', aud: 'authenticated', is_anonymous: true,
                user_metadata: { subject: 'forged', role: 'host', surf_king_profile: { nickname: 'Wave' } } } } }
        } },
    }))
    assert.equal(await verify('invalid'), null)
    assert.deepEqual(await verify('valid'), { subject: 'verified', nickname: 'Wave' })
})
