// Match the development browser's explicit Auth and private room gate.
// The launcher and CRA middleware share the same server-side eligibility test.
const DEVELOPMENT_PROJECT = 'https://eamxnvgmdnxsafpnqaiz.supabase.co'
const DEVELOPMENT_ORIGIN = 'http://localhost:3002'

function localRoomConfig(env) {
    const enabled = env.REACT_APP_ONLINE_AUTH_ENABLED
    const auth = enabled === 'true' || (enabled === undefined && env.REACT_APP_ONLINE_AUTH_PREVIEW === 'true')
    if (env.NODE_ENV !== 'development' || env.REACT_APP_ONLINE_ROOMS_PREVIEW !== 'true' ||
        env.REACT_APP_SUPABASE_URL !== DEVELOPMENT_PROJECT || !auth ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || '') ||
        (env.REACT_APP_ONLINE_AUTH_REDIRECT_URL && env.REACT_APP_ONLINE_AUTH_REDIRECT_URL !== DEVELOPMENT_ORIGIN + '/')) return null
    return { project: DEVELOPMENT_PROJECT, key: env.REACT_APP_SUPABASE_PUBLISHABLE_KEY }
}
module.exports = { localRoomConfig }
