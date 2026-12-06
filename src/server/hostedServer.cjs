const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs/promises')
const { createReadStream } = require('node:fs')
const { pipeline } = require('node:stream/promises')
const { createPrivateRoomGateway } = require('./privateRoomGateway.cjs')
const { isHostedRoot } = require('../auth/hostedOrigin.cjs')

const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.ico': 'image/x-icon', '.gif': 'image/gif', '.avif': 'image/avif',
    '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
    '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2',
    '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
    '.wav': 'audio/wav', '.mp4': 'video/mp4',
}
const invalid = () => { throw new Error('Invalid hosted room configuration') }

function hostedConfig(env) {
    if (env.SURF_KING_HOSTED_ROOMS !== 'true') return null
    const base = env.REACT_APP_ONLINE_AUTH_REDIRECT_URL || ''
    if (!isHostedRoot(base) ||
        env.SURF_KING_ONLINE_STORAGE !== 'postgres' ||
        env.REACT_APP_ONLINE_ROOMS_HOSTED !== 'true' ||
        env.REACT_APP_ONLINE_AUTH_ENABLED !== 'true' ||
        !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.REACT_APP_SUPABASE_URL || '') ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || '')) invalid()
    const { host, origin } = new URL(base)
    return { host, origin, project: env.REACT_APP_SUPABASE_URL, key: env.REACT_APP_SUPABASE_PUBLISHABLE_KEY }
}

// This boundary assumes Render terminates TLS and sets x-forwarded-proto.
// Never use forwarded headers to derive the allowed origin, player or room.
function hostedRequestAllowed(config, req) {
    return req.headers.host === config.host && req.headers.origin === config.origin &&
        req.headers['x-forwarded-proto'] === 'https' &&
        (!req.headers['x-forwarded-host'] || req.headers['x-forwarded-host'] === config.host)
}

function json(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(value))
}

async function createHostedServer({ buildDir, config = null, service, verify }) {
    const root = await fs.realpath(buildDir)
    if (!(await fs.stat(path.join(root, 'index.html'))).isFile()) throw new Error('Compiled app unavailable')
    if (config && (!service || !verify)) invalid()
    // Start durable state before the listener can acknowledge any commands.
    try { if (config) await service.start() } catch {
        await service.stop().catch(() => {})
        throw new Error('Hosted storage unavailable')
    }
    const gateway = config ? createPrivateRoomGateway({
        service, verify, requestAllowed: req => hostedRequestAllowed(config, req),
    }) : null
    let stopping = false
    const server = http.createServer({ maxHeaderSize: 16384, requestTimeout: 20000, headersTimeout: 10000 }, (req, res) => {
        handle(req, res).catch(() => {
            if (res.headersSent) res.destroy()
            else json(res, 503, { error: 'TEMPORARY_UNAVAILABLE' })
        })
    })
    server.maxHeadersCount = 64
    async function handle(req, res) {
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('X-Frame-Options', 'DENY')
        res.setHeader('Referrer-Policy', 'no-referrer')
        if (stopping) return json(res, 503, { error: 'TEMPORARY_UNAVAILABLE' })
        const raw = (req.url || '').split('?')[0]
        if (raw === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
            return json(res, 200, { status: 'ready' })
        }
        if (raw === '/api/private-rooms' && req.url === raw && gateway) return gateway(req, res)
        if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 404, { error: 'NOT_FOUND' })
        // HashRouter retains the root OAuth callback. Only exact public legal
        // routes map to additional HTML; no general HTML or SPA fallback.
        let decoded
        try { decoded = decodeURIComponent(raw) } catch { return json(res, 404, { error: 'NOT_FOUND' }) }
        if (!decoded.startsWith('/') || decoded.includes('\\') || decoded.includes('\0') ||
            decoded.split('/').some(part => part.startsWith('.')) ||
            decoded.startsWith('/api/') || decoded.startsWith('/games/') || decoded.startsWith('/socket.io/')) {
            return json(res, 404, { error: 'NOT_FOUND' })
        }
        const legal = { '/privacy': 'privacy/index.html', '/privacy/': 'privacy/index.html',
            '/terms': 'terms/index.html', '/terms/': 'terms/index.html' }
        const publicLegal = Object.hasOwn(legal, raw) ? legal[raw] : null
        const relative = decoded === '/' ? 'index.html' : publicLegal || decoded.slice(1)
        const ext = path.extname(relative).toLowerCase()
        if (!Object.hasOwn(MIME, ext) || (ext === '.html' && relative !== 'index.html' && !publicLegal)) return json(res, 404, { error: 'NOT_FOUND' })
        let actual, stat
        try {
            actual = await fs.realpath(path.join(root, relative))
            if (!actual.startsWith(root + path.sep)) return json(res, 404, { error: 'NOT_FOUND' })
            stat = await fs.stat(actual)
            if (!stat.isFile()) return json(res, 404, { error: 'NOT_FOUND' })
        } catch { return json(res, 404, { error: 'NOT_FOUND' }) }
        res.writeHead(200, {
            'Content-Type': MIME[ext], 'Content-Length': stat.size,
            'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
        })
        if (req.method === 'HEAD') return res.end()
        await pipeline(createReadStream(actual), res)
    }
    let shutdown
    function stop() {
        if (shutdown) return shutdown
        stopping = true
        shutdown = (async () => {
            const drain = new Promise((resolve, reject) => {
                if (!server.listening) return resolve()
                server.close(error => error ? reject(error) : resolve())
                server.closeIdleConnections()
            })
            const timeout = setTimeout(() => server.closeAllConnections(), 10000)
            timeout.unref()
            try { await drain } finally {
                clearTimeout(timeout)
                if (config) await service.stop()
            }
        })()
        return shutdown
    }
    return { server, stop }
}

async function main(env = process.env) {
    const config = hostedConfig(env)
    const port = Number(env.PORT || 10000)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT')
    let service, verify
    if (config) {
        const authority = require('../../node_modules/.cache/surf-king-online-engine/authority.cjs')
        const { createSupabaseRoomService } = require('./supabaseRoomService.cjs')
        const { createIdentityVerifier } = require('./identityVerifier.cjs')
        verify = createIdentityVerifier(config.project, config.key)
        service = createSupabaseRoomService({ env, authority, projectUrl: config.project })
    }
    const app = await createHostedServer({ buildDir: path.resolve(__dirname, '../../build'), config, service, verify })
    try {
        await new Promise((resolve, reject) => {
            app.server.once('error', reject)
            app.server.listen(port, '0.0.0.0', resolve)
        })
    } catch { await app.stop(); throw new Error('Hosted listener unavailable') }
    const shutdown = () => {
        const deadline = setTimeout(() => process.exit(1), 25000)
        deadline.unref()
        app.stop().then(() => { clearTimeout(deadline) }, () => process.exit(1))
    }
    process.once('SIGTERM', shutdown)
    process.once('SIGINT', shutdown)
    console.log('Surf King Node service listening on port ' + port)
}
if (require.main === module) main().catch(() => {
    console.error('Surf King failed to start; check compiled assets and private configuration.')
    process.exitCode = 1
})
module.exports = { hostedConfig, createHostedServer, hostedRequestAllowed }
