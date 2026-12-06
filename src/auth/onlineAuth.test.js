import { readProfile, profileMetadata } from './onlineProfile'
import { createOnlineAuth } from './createOnlineAuth'
import { isOnlineAuthEnabled, getOnlineAuthConfig, takeOnlineCallback, createConfiguredOnlineAuth } from './onlineAuthPreview'

const guest = { id: 'guest-a', is_anonymous: true, identities: [], user_metadata: { surf_king_profile: { nickname: 'Surfer', avatar: 'default' } } }
const google = { id: 'google-b', is_anonymous: false, identities: [{ provider: 'google', identity_data: { name: 'Google Name', picture: 'https://lh3.googleusercontent.com/photo' } }], user_metadata: {} }
const linked = { ...google, id: guest.id, user_metadata: guest.user_metadata }

function fixture(startUser = null, allowLinking = true) {
    let user = startUser
    let callbackUser = null
    let callbackError = null
    const values = new Map()
    const calls = []
    const storage = {
        getItem: key => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
        removeItem: key => values.delete(key),
    }
    const ok = data => ({ data, error: null })
    const auth = {
        getSession: async () => ok({ session: user ? { access_token: 'not-for-ui' } : null }),
        getUser: async () => ok({ user }),
        signInAnonymously: async options => {
            calls.push(['guest', options])
            user = { ...guest, user_metadata: options.options.data }
            return ok({})
        },
        signInWithOAuth: async options => { calls.push(['google', options]); return ok({}) },
        linkIdentity: async options => { calls.push(['link', options]); return ok({}) },
        exchangeCodeForSession: async code => {
            calls.push(['exchange', code])
            if (callbackError) return { error: callbackError }
            user = callbackUser
            return ok({})
        },
        updateUser: async ({ data }) => {
            user = { ...user, user_metadata: { ...user.user_metadata, ...data } }
            return ok({ user })
        },
        refreshSession: async () => ok({}),
        signOut: async () => { user = null; return ok({}) },
    }
    const adapter = createOnlineAuth({ auth, storage, redirectTo: 'http://localhost:3002/', allowLinking })
    return { adapter, auth, storage, calls, setCallback: (next, error = null) => { callbackUser = next; callbackError = error }, setUser: next => { user = next } }
}

test('Google defaults use name and photo; user customization wins', () => {
    expect(readProfile(google)).toEqual({ nickname: 'Google Name', avatar: 'google', photo: 'https://lh3.googleusercontent.com/photo', saved: false })
    expect(readProfile({ ...google, user_metadata: { surf_king_profile: { nickname: '  My   Nick  ', avatar: 'default' } } })).toEqual({
        nickname: 'My Nick', avatar: 'default', photo: 'https://lh3.googleusercontent.com/photo', saved: true,
    })
})

test('missing provider data falls back to empty nickname and default avatar', () => {
    expect(readProfile({ ...google, identities: [{ provider: 'google' }] })).toEqual({ nickname: '', avatar: 'default', photo: null, saved: false })
})

test('avatar cannot fetch arbitrary or misleading URLs', () => {
    for (const picture of ['https://googleusercontent.com.evil.test/photo', 'http://lh3.googleusercontent.com/a', 'https://attacker@lh3.googleusercontent.com/a', 'javascript:alert(1)']) {
        const profile = readProfile({ ...google, identities: [{ provider: 'google', identity_data: { picture } }] })
        expect(profile.photo).toBe(null)
        expect(profile.avatar).toBe('default')
    }
    expect(() => profileMetadata({ nickname: 'Surfer', avatar: 'google' }, guest)).toThrow('invalid_avatar')
})

test('guest nickname persists; no new guest is created when a session exists', async () => {
    const { adapter, calls } = fixture()
    expect((await adapter.restore()).status).toBe('signed-out')
    expect((await adapter.guest('  Wave Rider ')).identity.profile.nickname).toBe('Wave Rider')
    expect((await adapter.restore()).identity.subject).toBe(guest.id)
    await expect(adapter.guest('Second')).rejects.toThrow('session_exists')
    expect(calls.length).toBe(1)
})

test('Google login exchanges only a correlated code and exposes no token', async () => {
    const { adapter, setCallback, calls } = fixture()
    expect((await adapter.restore({ code: 'unrelated' })).status).toBe('blocked')
    expect(calls.length).toBe(0)
    expect((await adapter.google()).status).toBe('login-pending')
    expect((await adapter.restore()).status).toBe('login-pending')
    setCallback(google)
    const result = await adapter.restore({ code: 'pkce-code' })
    expect(result.identity.subject).toBe(google.id)
    expect(result.identity.profile.nickname).toBe('Google Name')
    expect(JSON.stringify(result).includes('not-for-ui')).toBe(false)
})

test('profile updates and refresh retain verified subject and customization', async () => {
    const { adapter } = fixture(google)
    await adapter.saveProfile(google.id, { nickname: 'Wave', avatar: 'default' })
    const result = await adapter.refresh()
    expect(result.identity.subject).toBe(google.id)
    expect(result.identity.profile.nickname).toBe('Wave')
    expect(result.identity.profile.avatar).toBe('default')
    await expect(adapter.saveProfile(guest.id, { nickname: 'Other', avatar: 'default' })).rejects.toThrow('subject_changed')
    expect((await adapter.signOut(google.id)).status).toBe('signed-out')
})

test('linking is disabled by default policy and preserves a Guest on valid conversion', async () => {
    const disabled = fixture(guest, false)
    await expect(disabled.adapter.linkGoogle(guest.id)).rejects.toThrow('linking_disabled')
    const { adapter, calls, setCallback } = fixture(guest)
    expect((await adapter.linkGoogle(guest.id)).status).toBe('link-pending')
    expect(calls[0][0]).toBe('link')
    expect(calls[0][1].options.queryParams).toEqual({ prompt: 'select_account' })
    await expect(adapter.signOut(guest.id)).rejects.toThrow('oauth_pending')
    setCallback(linked)
    const result = await adapter.restore({ code: 'pkce-code' })
    expect(result.identity.subject).toBe(guest.id)
    expect(result.identity.isGuest).toBe(false)
    expect(result.identity.profile.nickname).toBe('Surfer')
})

test('collision, cancellation and abandoned link retain the Guest if verified', async () => {
    const { adapter, setCallback } = fixture(guest)
    await adapter.linkGoogle(guest.id)
    setCallback(null, new Error('identity_already_exists'))
    expect((await adapter.restore({ code: 'pkce-code' })).identity.subject).toBe(guest.id)
    await adapter.linkGoogle(guest.id)
    const rejected = await adapter.restore({ rejected: true })
    expect(rejected.identity.isGuest).toBe(true)
    expect(rejected.message).toMatch(/may already be associated with another account/)
    await adapter.linkGoogle(guest.id)
    expect((await adapter.cancelLink()).identity.subject).toBe(guest.id)
})

test('wrong or missing linked identity stays blocked across session checks', async () => {
    for (const next of [google, null]) {
        const { adapter, setCallback } = fixture(guest)
        await adapter.linkGoogle(guest.id)
        setCallback(next)
        expect((await adapter.restore({ code: 'pkce-code' })).status).toBe('blocked')
        expect((await adapter.restore()).status).toBe('blocked')
        await expect(adapter.guest('New')).rejects.toThrow('session_exists')
    }
})

test('server verification failure is not mistaken for a ready identity', async () => {
    const { adapter, auth } = fixture(guest)
    auth.getUser = async () => ({ error: new Error('network') })
    await expect(adapter.restore()).rejects.toThrow('network')
})

const devEnv = {
    NODE_ENV: 'development', REACT_APP_ONLINE_AUTH_PREVIEW: 'true',
    REACT_APP_SUPABASE_URL: 'https://eamxnvgmdnxsafpnqaiz.supabase.co',
    REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
}
const devLocation = { origin: 'http://localhost:3002', pathname: '/' }
const hostedEnv = {
    NODE_ENV: 'production',
    REACT_APP_ONLINE_AUTH_ENABLED: 'true',
    REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king/',
    REACT_APP_SUPABASE_URL: 'https://anotherproject.supabase.co',
    REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
}
const hostedLocation = { origin: 'https://example.test', pathname: '/surf-king/' }

test('existing localhost environment preserves session and default linking', () => {
    const browser = { location: devLocation, localStorage: fixture().storage }
    expect(isOnlineAuthEnabled(devEnv, browser.location)).toBe(true)
    expect(isOnlineAuthEnabled({ ...devEnv, NODE_ENV: 'production' }, browser.location)).toBe(false)
    expect(isOnlineAuthEnabled({ ...devEnv, REACT_APP_ONLINE_AUTH_ENABLED: 'false' }, browser.location)).toBe(false)
    expect(isOnlineAuthEnabled({ ...devEnv, REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' }, browser.location)).toBe(false)
    expect(isOnlineAuthEnabled(devEnv, hostedLocation)).toBe(false)
    let options
    const adapter = createConfiguredOnlineAuth({ env: devEnv, browser, createClient: (_url, _key, value) => { options = value; return { auth: fixture().auth } } })
    expect(adapter.allowLinking).toBe(true)
    expect(options.auth.storageKey).toBe('surf-king-online-auth-v1')
    expect(options.auth.flowType).toBe('pkce')
    expect(options.auth.detectSessionInUrl).toBe(false)
})

test('explicit HTTPS configuration enables hosted Auth without enabling linking', async () => {
    const f = fixture()
    const browser = { location: hostedLocation, localStorage: f.storage }
    expect(isOnlineAuthEnabled(hostedEnv, hostedLocation)).toBe(true)
    expect(isOnlineAuthEnabled({ ...hostedEnv, NODE_ENV: 'development' }, hostedLocation)).toBe(true)
    expect(isOnlineAuthEnabled({ ...hostedEnv, REACT_APP_ONLINE_AUTH_ENABLED: 'false' }, hostedLocation)).toBe(false)
    expect(isOnlineAuthEnabled({ ...hostedEnv, REACT_APP_ONLINE_AUTH_ENABLED: undefined }, hostedLocation)).toBe(false)
    let options
    const adapter = createConfiguredOnlineAuth({ env: hostedEnv, browser, createClient: (url, key, value) => {
        expect(url).toBe(hostedEnv.REACT_APP_SUPABASE_URL)
        expect(key).toBe(hostedEnv.REACT_APP_SUPABASE_PUBLISHABLE_KEY)
        options = value
        return { auth: f.auth }
    } })
    expect(adapter.allowLinking).toBe(false)
    expect(options.auth.flowType).toBe('pkce')
    expect(options.auth.detectSessionInUrl).toBe(false)
    await adapter.google()
    expect(f.calls[0][1].options.redirectTo).toBe(hostedEnv.REACT_APP_ONLINE_AUTH_REDIRECT_URL)
    await expect(adapter.linkGoogle(guest.id)).rejects.toThrow('linking_disabled')
})

test('hosted configurations reject invalid credentials, origins and callback paths', () => {
    for (const patch of [
        { REACT_APP_SUPABASE_URL: 'http://anotherproject.supabase.co' },
        { REACT_APP_SUPABASE_URL: 'https://anotherproject.supabase.co.evil.test' },
        { REACT_APP_SUPABASE_URL: 'https://anotherproject.supabase.co/rest/v1' },
        { REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' },
        { REACT_APP_SUPABASE_PUBLISHABLE_KEY: '' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: '' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://other.test/surf-king/' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king/?next=other' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king/?' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king/#' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://user@example.test/surf-king/' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/other/' },
        { REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/surf-king/../surf-king/' },
    ]) expect(getOnlineAuthConfig({ ...hostedEnv, ...patch }, hostedLocation)).toBe(null)
    expect(getOnlineAuthConfig({ ...hostedEnv, REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'http://example.test/surf-king/' },
        { ...hostedLocation, origin: 'http://example.test' })).toBe(null)
})

test('hosted SDK session and OAuth correlation are isolated by provider and application path', async () => {
    const config = getOnlineAuthConfig(hostedEnv, hostedLocation)
    const other = getOnlineAuthConfig({ ...hostedEnv, REACT_APP_SUPABASE_URL: 'https://otherproject.supabase.co' }, hostedLocation)
    const otherPath = getOnlineAuthConfig({ ...hostedEnv, REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://example.test/other/' },
        { ...hostedLocation, pathname: '/other/' })
    for (const x of [other, otherPath]) {
        expect(config.storageKey === x.storageKey).toBe(false)
        expect(config.attemptKey === x.attemptKey).toBe(false)
    }
    const f = fixture()
    const browser = { location: hostedLocation, localStorage: f.storage }
    const createClient = () => ({ auth: f.auth })
    await createConfiguredOnlineAuth({ env: hostedEnv, browser, createClient }).google()
    const differentProject = createConfiguredOnlineAuth({
        env: { ...hostedEnv, REACT_APP_SUPABASE_URL: 'https://otherproject.supabase.co' }, browser, createClient,
    })
    expect((await differentProject.restore({ code: 'unrelated' })).status).toBe('blocked')
    expect(f.calls.length).toBe(1)
})

test('callback removes query or implicit token fragments before HashRouter starts', () => {
    for (const [env, url, path] of [
        [devEnv, 'http://localhost:3002/', '/'],
        [hostedEnv, 'https://example.test/surf-king/', '/surf-king/'],
    ]) {
        for (const suffix of ['?code=test', '#access_token=secret', '?error=access_denied']) {
            let replacement
            const result = takeOnlineCallback({ location: { href: url + suffix }, history: { replaceState: (_state, _title, value) => { replacement = value } } }, env)
            expect(replacement).toBe(path + '#/online')
            expect(result.rejected).toBe(suffix !== '?code=test')
            expect(result.code).toBe(suffix === '?code=test' ? 'test' : null)
        }
    }
})

test('ordinary navigation, disabled environments and unconfigured paths cannot consume a callback', () => {
    for (const [env, href] of [
        [devEnv, 'http://localhost:3002/?code=test#/local'],
        [devEnv, 'http://localhost:3002/other?code=test'],
        [hostedEnv, 'https://example.test/other/?code=test'],
        [hostedEnv, 'https://other.test/surf-king/?code=test'],
        [hostedEnv, 'https://example.test/surf-king/?code=test#/local'],
        [{ ...hostedEnv, REACT_APP_ONLINE_AUTH_ENABLED: 'false' }, 'https://example.test/surf-king/?code=test'],
    ]) {
        let replaced = false
        expect(takeOnlineCallback({ location: { href }, history: { replaceState: () => { replaced = true } } }, env)).toEqual({})
        expect(replaced).toBe(false)
    }
})

test('an explicitly configured local production build supports sign-in but not linking', () => {
    const env = {
        ...devEnv, NODE_ENV: 'production', REACT_APP_ONLINE_AUTH_ENABLED: 'true',
        REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'http://localhost:3002/',
    }
    const config = getOnlineAuthConfig(env, devLocation)
    expect(config.redirectTo).toBe('http://localhost:3002/')
    expect(config.allowLinking).toBe(false)
    expect(config.storageKey === getOnlineAuthConfig(devEnv, devLocation).storageKey).toBe(false)
})


test('room request binds bearer identity to the expected subject and fixed same-origin API', async () => {
    const f = fixture(guest)
    const roomFetch = jest.fn(async () => ({ ok: true, json: async () => ({ room: null }) }))
    const adapter = createOnlineAuth({ auth: f.auth, storage: f.storage, redirectTo: 'http://localhost:3002/', roomFetch })
    expect(adapter.roomsAvailable).toBe(true)
    await expect(adapter.roomRequest(google.id, { action: 'mine' })).rejects.toThrow('UNAUTHENTICATED')
    expect(roomFetch).not.toHaveBeenCalled()
    expect(await adapter.roomRequest(guest.id, { action: 'mine' })).toEqual({ room: null })
    expect(roomFetch).toHaveBeenCalledWith('/api/private-rooms', {
        method: 'POST', redirect: 'error', cache: 'no-store', credentials: 'omit', signal: expect.any(AbortSignal),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-for-ui' },
        body: JSON.stringify({ action: 'mine' }),
    })
    await expect(f.adapter.roomRequest(guest.id, { action: 'mine' })).rejects.toThrow('FORBIDDEN')
    expect(f.adapter.roomsAvailable).toBe(false)
})

test('room preview is opt-in and never enabled for hosted auth', () => {
    const f = fixture()
    const createClient = () => ({ auth: f.auth })
    const fetch = jest.fn()
    const localBrowser = { location: devLocation, localStorage: f.storage, fetch }
    const hostedBrowser = { ...localBrowser, location: hostedLocation }
    expect(createConfiguredOnlineAuth({ createClient, env: devEnv, browser: localBrowser }).roomsAvailable).toBe(false)
    expect(createConfiguredOnlineAuth({ createClient, env: { ...devEnv, REACT_APP_ONLINE_ROOMS_PREVIEW: 'true' }, browser: localBrowser }).roomsAvailable).toBe(true)
    expect(createConfiguredOnlineAuth({ createClient, env: { ...hostedEnv, REACT_APP_ONLINE_ROOMS_PREVIEW: 'true' }, browser: hostedBrowser }).roomsAvailable).toBe(false)
})


test.each(['surf-king-fixture.onrender.com', 'surfking.com.br'])('hosted room transport is explicit and limited to the configured HTTPS root (%s)', host => {
    const f = fixture()
    const env = { ...hostedEnv, NODE_ENV: 'production', REACT_APP_ONLINE_ROOMS_HOSTED: 'true',
        REACT_APP_ONLINE_AUTH_REDIRECT_URL: `https://${host}/` }
    const browser = { location: { origin: `https://${host}`, pathname: '/' },
        localStorage: f.storage, fetch: jest.fn() }
    const createClient = () => ({ auth: f.auth })
    const adapter = createConfiguredOnlineAuth({ createClient, env, browser })
    expect(adapter.roomsAvailable).toBe(true)
    expect(getOnlineAuthConfig(env, browser.location).allowLinking).toBe(false)
    expect(createConfiguredOnlineAuth({ createClient, env: { ...env, REACT_APP_ONLINE_ROOMS_HOSTED: 'false' }, browser }).roomsAvailable).toBe(false)
    expect(createConfiguredOnlineAuth({ createClient, env: { ...hostedEnv, REACT_APP_ONLINE_ROOMS_HOSTED: 'true' },
        browser: { ...browser, location: hostedLocation } }).roomsAvailable).toBe(false)
})

test.each(['www.surfking.com.br', 'surfking.com.br.evil.test', 'evil-surfking.com.br'])('hosted room transport rejects unapproved host %s', host => {
    const f = fixture()
    const origin = `https://${host}`
    const env = { ...hostedEnv, NODE_ENV: 'production', REACT_APP_ONLINE_ROOMS_HOSTED: 'true',
        REACT_APP_ONLINE_AUTH_REDIRECT_URL: origin + '/' }
    const browser = { location: { origin, pathname: '/' }, localStorage: f.storage, fetch: jest.fn() }
    expect(createConfiguredOnlineAuth({ createClient: () => ({ auth: f.auth }), env, browser }).roomsAvailable).toBe(false)
})

test('custom-domain Auth refuses the old origin and the wrong callback path', () => {
    const env = { ...hostedEnv, REACT_APP_ONLINE_AUTH_REDIRECT_URL: 'https://surfking.com.br/' }
    expect(isOnlineAuthEnabled(env, { origin: 'https://surfking.com.br', pathname: '/' })).toBe(true)
    expect(isOnlineAuthEnabled(env, { origin: 'https://surf-king.onrender.com', pathname: '/' })).toBe(false)
    expect(isOnlineAuthEnabled(env, { origin: 'https://surfking.com.br', pathname: '/other/' })).toBe(false)
})

test('history has its own authorized response envelope, without a room mutation', async () => {
    const f = fixture(guest)
    const input = { action: 'history', roomId: 'room', matchId: 'match', beforeRevision: null }
    const history = { matchId: 'match', revision: 3, events: [{ revision: 3, seat: 0, type: 'pass' }], nextBeforeRevision: null }
    let payload = { history }
    const roomFetch = jest.fn(async () => ({ ok: true, json: async () => payload }))
    const adapter = createOnlineAuth({ auth: f.auth, storage: f.storage, redirectTo: 'http://localhost:3002/', roomFetch })
    await expect(adapter.roomRequest(google.id, input)).rejects.toThrow('UNAUTHENTICATED')
    expect(roomFetch).not.toHaveBeenCalled()
    await expect(adapter.roomRequest(guest.id, input)).resolves.toEqual({ history })
    expect(roomFetch).toHaveBeenLastCalledWith('/api/private-rooms', expect.objectContaining({ body: JSON.stringify(input) }))
    await expect(adapter.roomRequest(guest.id, { action: 'mine' })).rejects.toThrow('TEMPORARY_UNAVAILABLE')
    for (const wrong of [{ room: null }, { history: { ...history, matchId: 'other' } },
        { history: { ...history, nextBeforeRevision: '3' } }, { history: { ...history, events: Array(51).fill(history.events[0]) } }]) {
        payload = wrong
        await expect(adapter.roomRequest(guest.id, input)).rejects.toThrow('TEMPORARY_UNAVAILABLE')
    }
})


test('timed-out identity verification cannot dispatch a late room command', async () => {
    jest.useFakeTimers()
    try {
        const f = fixture(guest)
        let resolveSession
        const auth = { ...f.auth, getSession: () => new Promise(resolve => { resolveSession = resolve }) }
        const roomFetch = jest.fn()
        const adapter = createOnlineAuth({ auth, storage: f.storage, redirectTo: 'http://localhost:3002/', roomFetch })
        const result = adapter.roomRequest(guest.id, { action: 'mine' })
        const assertion = expect(result).rejects.toThrow('TEMPORARY_UNAVAILABLE')
        await Promise.resolve()
        jest.advanceTimersByTime(30000)
        await assertion
        resolveSession({ data: { session: { access_token: 'late-token' } } })
        await Promise.resolve()
        expect(roomFetch).not.toHaveBeenCalled()
    } finally { jest.useRealTimers() }
})
