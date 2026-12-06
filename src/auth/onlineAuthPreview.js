import { createOnlineAuth } from './createOnlineAuth'
import hostedOrigin from './hostedOrigin.cjs'

const { isHostedRoot } = hostedOrigin

const STORAGE_KEY = 'surf-king-online-auth-v1'
const DEVELOPMENT_PROJECT = 'https://eamxnvgmdnxsafpnqaiz.supabase.co'
const DEVELOPMENT_ORIGIN = 'http://localhost:3002'

// Local development keeps its existing configuration and browser session.
// Hosted builds must explicitly supply their exact HTTPS application URL.
export function getOnlineAuthConfig(env, location) {
    const projectUrl = env.REACT_APP_SUPABASE_URL || ''
    const key = env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || ''
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(projectUrl) ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null

    const localDevelopment = env.NODE_ENV === 'development' &&
        location.origin === DEVELOPMENT_ORIGIN && projectUrl === DEVELOPMENT_PROJECT
    const enabled = env.REACT_APP_ONLINE_AUTH_ENABLED
    const legacy = enabled === undefined && localDevelopment &&
        env.REACT_APP_ONLINE_AUTH_PREVIEW === 'true'
    if (enabled !== 'true' && !legacy) return null

    const redirectTo = env.REACT_APP_ONLINE_AUTH_REDIRECT_URL ||
        (localDevelopment ? DEVELOPMENT_ORIGIN + '/' : '')
    try {
        const redirect = new URL(redirectTo)
        const validProtocol = redirect.protocol === 'https:' ||
            (redirect.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(redirect.hostname))
        // Canonical application base path only, without credentials, query, hash,
        // wildcards, encoded separators or a cross-origin redirect.
        if (!validProtocol || redirect.origin !== location.origin ||
            redirect.username || redirect.password || redirectTo.includes('?') || redirectTo.includes('#') ||
            !/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(redirect.pathname) ||
            redirect.href !== redirectTo ||
            location.pathname !== redirect.pathname) return null
        const local = localDevelopment && redirect.pathname === '/'
        const namespace = local ? '' : ':' + projectUrl + ':' + redirect.pathname
        return {
            projectUrl, key, redirectTo,
            callbackPath: redirect.pathname,
            storageKey: STORAGE_KEY + namespace,
            attemptKey: 'surf-king-online-auth-attempt-v1' + namespace,
            // Hosted linking remains gated on actual provider collision tests.
            allowLinking: local,
        }
    } catch {
        return null
    }
}

export function isOnlineAuthEnabled(env, location) {
    return getOnlineAuthConfig(env, location) !== null
}

export function takeOnlineCallback(browser, env = process.env) {
    const url = new URL(browser.location.href)
    const config = getOnlineAuthConfig(env, url)
    if (!config || url.pathname !== config.callbackPath || url.hash.startsWith('#/')) return {}
    const params = url.searchParams
    const code = params.get('code')
    const rejected = params.has('error') || params.has('error_code')
    const fragment = new URLSearchParams(url.hash.slice(1))
    const fragmentError = fragment.has('error') || fragment.has('error_code')
    // Reject implicit-flow credentials rather than leave them in the URL or router.
    const implicit = fragment.has('access_token') || fragment.has('refresh_token')
    if (!code && !rejected && !fragmentError && !implicit) return {}
    browser.history.replaceState(null, '', config.callbackPath + '#/online')
    return { code: rejected || fragmentError || implicit ? null : code, rejected: rejected || fragmentError || implicit }
}

export function createConfiguredOnlineAuth({ createClient, env, browser }) {
    const config = getOnlineAuthConfig(env, browser.location)
    if (!config) throw new Error('online_auth_unavailable')
    const client = createClient(config.projectUrl, config.key, {
        auth: {
            flowType: 'pkce',
            detectSessionInUrl: false,
            persistSession: true,
            autoRefreshToken: true,
            storageKey: config.storageKey,
        },
    })
    return createOnlineAuth({
        auth: client.auth,
        storage: browser.localStorage,
        redirectTo: config.redirectTo,
        attemptKey: config.attemptKey,
        allowLinking: config.allowLinking,
        // Hosted rooms require a separate explicit build flag and canonical
        // approved hosted HTTPS root. Hosted linking remains disabled.
        roomFetch: ((config.allowLinking && env.REACT_APP_ONLINE_ROOMS_PREVIEW === 'true') ||
            (env.NODE_ENV === 'production' && env.REACT_APP_ONLINE_ROOMS_HOSTED === 'true' &&
                isHostedRoot(config.redirectTo))) && typeof browser.fetch === 'function'
            ? browser.fetch.bind(browser) : undefined,
    })
}
