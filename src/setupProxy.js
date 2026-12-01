// CRA loads this middleware only in the development server. Never start the stock
// boardgame.io server for private rooms. The local preview is explicitly opt-in.
module.exports = function setupProxy(app) {
    const env = process.env
    const project = 'https://eamxnvgmdnxsafpnqaiz.supabase.co'
    if (env.NODE_ENV !== 'development' || env.REACT_APP_ONLINE_ROOMS_PREVIEW !== 'true' ||
        env.REACT_APP_SUPABASE_URL !== project ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || '') ||
        env.REACT_APP_ONLINE_AUTH_ENABLED === 'false' ||
        (env.REACT_APP_ONLINE_AUTH_ENABLED !== 'true' && env.REACT_APP_ONLINE_AUTH_PREVIEW !== 'true') ||
        (env.REACT_APP_ONLINE_AUTH_REDIRECT_URL && env.REACT_APP_ONLINE_AUTH_REDIRECT_URL !== 'http://localhost:3002/')) return

    const { createClient } = require('@supabase/supabase-js')
    const { createPrivateRoomGateway } = require('./server/privateRoomGateway.cjs')
    const { createPrivateRooms } = require('./server/privateRooms.cjs')
    const path = require('node:path')
    const { execFileSync } = require('node:child_process')
    execFileSync(process.execPath, [path.join(__dirname, '../scripts/build-online-engine.cjs')], { stdio: 'inherit' })
    const authority = require(path.join(__dirname, '../node_modules/.cache/surf-king-online-engine/authority.cjs'))
    const provider = createClient(project, env.REACT_APP_SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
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
        async verify(token) {
            const { data, error } = await provider.auth.getUser(token)
            if (error) {
                if (error.status === 401 || error.status === 403 || error.status === 400) return null
                throw new Error('identity_unavailable')
            }
            const user = data?.user
            if (!user || user.aud !== 'authenticated' || typeof user.is_anonymous !== 'boolean') return null
            return { subject: user.id, nickname: user.user_metadata?.surf_king_profile?.nickname }
        },
    })
    app.post('/api/private-rooms', (req, res) => {
        gateway(req, res).catch(() => {
            if (!res.headersSent) res.status(503).set('Cache-Control', 'no-store').json({ error: 'TEMPORARY_UNAVAILABLE' })
            else res.end()
        })
    })
}
