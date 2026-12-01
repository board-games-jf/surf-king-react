import { createOnlineAuth } from './createOnlineAuth'

const STORAGE_KEY = 'surf-king-online-auth-v1'

// This initial entry is only for the already authorized local development project.
// The caller passes the installed, pinned Supabase createClient function.
export function isOnlineAuthPreviewEnabled(env, location) {
    return env.NODE_ENV === 'development' &&
        env.REACT_APP_ONLINE_AUTH_PREVIEW === 'true' &&
        location.origin === 'http://localhost:3002' &&
        env.REACT_APP_SUPABASE_URL === 'https://eamxnvgmdnxsafpnqaiz.supabase.co' &&
        /^sb_publishable_[A-Za-z0-9_-]+$/.test(env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || '')
}

export function takeOnlineCallback(browser) {
    const url = new URL(browser.location.href)
    if (url.pathname !== '/' || url.hash.startsWith('#/')) return {}
    const params = url.searchParams
    const code = params.get('code')
    const rejected = params.has('error') || params.has('error_code')
    const fragment = new URLSearchParams(url.hash.slice(1))
    const fragmentError = fragment.has('error') || fragment.has('error_code')
    // Reject implicit-flow credentials rather than leave them in the URL or router.
    const implicit = fragment.has('access_token') || fragment.has('refresh_token')
    if (!code && !rejected && !fragmentError && !implicit) return {}
    // Only the root callback is allowlisted for this localhost preview.
    browser.history.replaceState(null, '', '/#/online')
    return { code: rejected || fragmentError || implicit ? null : code, rejected: rejected || fragmentError || implicit }
}

export function createConfiguredOnlineAuth({ createClient, env, browser }) {
    if (!isOnlineAuthPreviewEnabled(env, browser.location)) throw new Error('online_preview_unavailable')
    const client = createClient(env.REACT_APP_SUPABASE_URL, env.REACT_APP_SUPABASE_PUBLISHABLE_KEY, {
        auth: {
            flowType: 'pkce',
            detectSessionInUrl: false,
            persistSession: true,
            autoRefreshToken: true,
            storageKey: STORAGE_KEY,
        },
    })
    return createOnlineAuth({
        auth: client.auth,
        storage: browser.localStorage,
        redirectTo: browser.location.origin + '/',
        allowLinking: env.REACT_APP_ONLINE_LINKING_PREVIEW === 'true',
    })
}
