// CRA loads this middleware only in the development server. Never start the stock
// boardgame.io server for private rooms. The local preview is explicitly opt-in.
module.exports = function setupProxy(app) {
    const env = process.env
    const config = require('./server/localRoomConfig.cjs').localRoomConfig(env)
    if (!config) return
    const { project, key } = config

    const { createIdentityVerifier } = require('./server/identityVerifier.cjs')
    const { createPrivateRoomGateway } = require('./server/privateRoomGateway.cjs')
    const { createPrivateRooms } = require('./server/privateRooms.cjs')
    const path = require('node:path')
    const { execFileSync } = require('node:child_process')
    execFileSync(process.execPath, [path.join(__dirname, '../scripts/build-online-engine.cjs')], { stdio: 'inherit' })
    const authority = require(path.join(__dirname, '../node_modules/.cache/surf-king-online-engine/authority.cjs'))
    const mode = env.SURF_KING_ONLINE_STORAGE || 'memory'
    if (!['memory', 'postgres'].includes(mode)) throw new Error('Invalid online storage mode')
    let service = createPrivateRooms({ authority })
    if (mode === 'postgres') {
        const { createSupabaseRoomService } = require('./server/supabaseRoomService.cjs')
        service = createSupabaseRoomService({ env, authority, projectUrl: project })
        // A failed DB preflight leaves online requests unavailable; no memory fallback.
        service.start().catch(() => console.error('Online storage unavailable; check the private server configuration.'))
    }
    const gateway = createPrivateRoomGateway({
        service,
        verify: createIdentityVerifier(project, key),
    })
    app.post('/api/private-rooms', (req, res) => {
        gateway(req, res).catch(() => {
            if (!res.headersSent) res.status(503).set('Cache-Control', 'no-store').json({ error: 'TEMPORARY_UNAVAILABLE' })
            else res.end()
        })
    })
}
