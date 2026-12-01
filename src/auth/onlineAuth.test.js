import { readProfile, profileMetadata } from './onlineProfile'
import { createOnlineAuth } from './createOnlineAuth'
import { isOnlineAuthPreviewEnabled, takeOnlineCallback, createConfiguredOnlineAuth } from './onlineAuthPreview'

const guest = {
    id: 'guest-a',
    is_anonymous: true,
    identities: [],
    user_metadata: { surf_king_profile: { nickname: 'Surfer', avatar: 'default' } },
}
const google = {
    id: 'google-b',
    is_anonymous: false,
    identities: [
        {
            provider: 'google',
            identity_data: { name: 'Google Name', picture: 'https://lh3.googleusercontent.com/photo' },
        },
    ],
    user_metadata: {},
}
const linked = { ...google, id: guest.id, user_metadata: guest.user_metadata }

function fixture(startUser = null, allowLinking = true) {
    let user = startUser
    let callbackUser = null
    let callbackError = null
    const values = new Map()
    const calls = []
    const storage = {
        getItem: (key) => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    }
    const ok = (data) => ({ data, error: null })
    const auth = {
        getSession: async () => ok({ session: user ? { access_token: 'not-for-ui' } : null }),
        getUser: async () => ok({ user }),
        signInAnonymously: async (options) => {
            calls.push(['guest', options])
            user = { ...guest, user_metadata: options.options.data }
            return ok({})
        },
        signInWithOAuth: async (options) => {
            calls.push(['google', options])
            return ok({})
        },
        linkIdentity: async (options) => {
            calls.push(['link', options])
            return ok({})
        },
        exchangeCodeForSession: async (code) => {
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
        signOut: async () => {
            user = null
            return ok({})
        },
    }
    const adapter = createOnlineAuth({ auth, storage, redirectTo: 'http://localhost:3002/', allowLinking })
    return {
        adapter,
        auth,
        storage,
        calls,
        setCallback: (next, error = null) => {
            callbackUser = next
            callbackError = error
        },
        setUser: (next) => {
            user = next
        },
    }
}

test('Google defaults use name and photo; user customization wins', () => {
    expect(readProfile(google)).toEqual({
        nickname: 'Google Name',
        avatar: 'google',
        photo: 'https://lh3.googleusercontent.com/photo',
        saved: false,
    })
    expect(
        readProfile({
            ...google,
            user_metadata: { surf_king_profile: { nickname: '  My   Nick  ', avatar: 'default' } },
        })
    ).toEqual({
        nickname: 'My Nick',
        avatar: 'default',
        photo: 'https://lh3.googleusercontent.com/photo',
        saved: true,
    })
})

test('missing provider data falls back to empty nickname and default avatar', () => {
    expect(readProfile({ ...google, identities: [{ provider: 'google' }] })).toEqual({
        nickname: '',
        avatar: 'default',
        photo: null,
        saved: false,
    })
})

test('avatar cannot fetch arbitrary or misleading URLs', () => {
    for (const picture of [
        'https://googleusercontent.com.evil.test/photo',
        'http://lh3.googleusercontent.com/a',
        'https://attacker@lh3.googleusercontent.com/a',
        'javascript:alert(1)',
    ]) {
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
    await expect(adapter.saveProfile(guest.id, { nickname: 'Other', avatar: 'default' })).rejects.toThrow(
        'subject_changed'
    )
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

test('preview configuration is development-only, on the authorized localhost origin, with publishable key', () => {
    const env = {
        NODE_ENV: 'development',
        REACT_APP_ONLINE_AUTH_PREVIEW: 'true',
        REACT_APP_SUPABASE_URL: 'https://eamxnvgmdnxsafpnqaiz.supabase.co',
        REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    }
    const browser = { location: { origin: 'http://localhost:3002' }, localStorage: fixture().storage }
    expect(isOnlineAuthPreviewEnabled(env, browser.location)).toBe(true)
    expect(isOnlineAuthPreviewEnabled({ ...env, NODE_ENV: 'production' }, browser.location)).toBe(false)
    expect(
        isOnlineAuthPreviewEnabled({ ...env, REACT_APP_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' }, browser.location)
    ).toBe(false)
    expect(isOnlineAuthPreviewEnabled(env, { origin: 'https://example.test' })).toBe(false)
    let options
    const adapter = createConfiguredOnlineAuth({
        env,
        browser,
        createClient: (_url, _key, value) => {
            options = value
            return { auth: fixture().auth }
        },
    })
    expect(adapter.allowLinking).toBe(false)
    expect(options.auth.flowType).toBe('pkce')
    expect(options.auth.detectSessionInUrl).toBe(false)
})

test('callback removes query or implicit token fragments before HashRouter starts', () => {
    for (const href of ['http://localhost:3002/?code=test', 'http://localhost:3002/#access_token=secret']) {
        let replacement
        const result = takeOnlineCallback({
            location: { href },
            history: {
                replaceState: (_state, _title, url) => {
                    replacement = url
                },
            },
        })
        expect(replacement).toBe('/#/online')
        expect(result.rejected).toBe(href.includes('access_token'))
        expect(result.code).toBe(href.includes('access_token') ? null : 'test')
    }
})

test('ordinary HashRouter navigation and non-root paths are not consumed as OAuth callbacks', () => {
    for (const href of ['http://localhost:3002/?code=test#/local', 'http://localhost:3002/other?code=test']) {
        let replaced = false
        expect(
            takeOnlineCallback({
                location: { href },
                history: {
                    replaceState: () => {
                        replaced = true
                    },
                },
            })
        ).toEqual({})
        expect(replaced).toBe(false)
    }
})
