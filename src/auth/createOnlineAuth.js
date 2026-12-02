import { withRoomDeadline } from './roomDeadline'
import { PROFILE_KEY, normalizeNickname, profileMetadata, readProfile } from './onlineProfile'

const ATTEMPT = 'surf-king-online-auth-attempt-v1'

function unwrap(result) {
    if (result.error) throw result.error
    return result.data
}

function hasGoogle(user) {
    return user.identities?.some(identity => identity.provider === 'google') === true
}

// Only the verified subject is identity. No credentials leave this adapter.
// The SDK instance must use PKCE and detectSessionInUrl:false.
export function createOnlineAuth({ auth, storage, redirectTo, allowLinking = false, attemptKey = ATTEMPT, roomFetch }) {
    function attempt() {
        const raw = storage.getItem(attemptKey)
        if (!raw) return null
        const value = JSON.parse(raw)
        if (value.kind === 'login') return value
        if (value.kind === 'link' && typeof value.subject === 'string' && value.subject) return value
        throw new Error('invalid_oauth_attempt')
    }

    function remember(value) {
        storage.setItem(attemptKey, JSON.stringify(value))
    }

    function clear() {
        storage.removeItem(attemptKey)
    }

    async function verifiedUser() {
        const { session } = unwrap(await auth.getSession())
        if (!session) return null
        const { user } = unwrap(await auth.getUser())
        if (!user?.id || typeof user.is_anonymous !== 'boolean') throw new Error('identity_unverified')
        return user
    }

    function identity(user) {
        return { subject: user.id, isGuest: user.is_anonymous, profile: readProfile(user) }
    }

    async function inspect({ rejected = false, abandoned = false } = {}) {
        const pending = attempt()
        const user = await verifiedUser()
        if (pending?.kind === 'link') {
            if (!user || user.id !== pending.subject) return { status: 'blocked', message: 'Original Guest identity could not be verified. Do not retry or create another account.' }
            if (!user.is_anonymous && hasGoogle(user) && !rejected) {
                clear()
                return { status: 'ready', identity: identity(user), message: 'Google linked to the original identity.' }
            }
            if (user.is_anonymous && !hasGoogle(user)) {
                if (rejected || abandoned) {
                    clear()
                    return { status: 'ready', identity: identity(user), message: rejected ? 'Google could not be linked. It may already be associated with another account. Your Guest profile was retained.' : 'Google not linked. Original Guest retained.' }
                }
                return { status: 'link-pending', identity: identity(user), message: 'Linking has not been confirmed. Close any outstanding consent page before cancelling.' }
            }
            return { status: 'blocked', message: 'Unexpected identity after linking. No account conversion confirmed.' }
        }
        if (pending?.kind === 'login') {
            if (user && (user.is_anonymous || !hasGoogle(user) || rejected)) {
                return { status: 'blocked', message: 'Google login could not be confirmed.' }
            }
            if (!user && !rejected && !abandoned) return { status: 'login-pending', message: 'Complete Google consent or close it before cancelling.' }
            clear()
        }
        return user
            ? { status: 'ready', identity: identity(user) }
            : { status: 'signed-out', message: rejected ? 'Sign-in was cancelled or unsuccessful.' : undefined }
    }

    async function requireUser(subject) {
        if (attempt()) throw new Error('oauth_pending')
        const user = await verifiedUser()
        if (!user || user.id !== subject) throw new Error('subject_changed')
        return user
    }

    return {
        async restore(callback = {}) {
            const pending = attempt()
            if (callback.code && !callback.rejected) {
                if (!pending) return { status: 'blocked', message: 'Unexpected OAuth callback. Restart sign-in only after reviewing the session.' }
                const result = await auth.exchangeCodeForSession(callback.code)
                return inspect({ rejected: Boolean(result.error) || Boolean(callback.rejected) })
            }
            return inspect({ rejected: Boolean(callback.rejected) })
        },
        async guest(nickname) {
            if (attempt() || await verifiedUser()) throw new Error('session_exists')
            const name = normalizeNickname(nickname)
            if (!name) throw new Error('nickname_required')
            unwrap(await auth.signInAnonymously({ options: { data: { [PROFILE_KEY]: { nickname: name, avatar: 'default' } } } }))
            const user = await verifiedUser()
            if (!user?.is_anonymous) throw new Error('guest_unverified')
            return { status: 'ready', identity: identity(user) }
        },
        async google() {
            if (attempt() || await verifiedUser()) throw new Error('session_exists')
            remember({ kind: 'login' })
            const result = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
            if (result.error) {
                clear()
                throw result.error
            }
            return { status: 'login-pending', message: 'Complete Google consent.' }
        },
        cancelGoogle() {
            if (attempt()?.kind !== 'login') throw new Error('no_login_attempt')
            return inspect({ abandoned: true })
        },
        async linkGoogle(subject) {
            if (!allowLinking) throw new Error('linking_disabled')
            const user = await requireUser(subject)
            if (!user.is_anonymous || hasGoogle(user)) throw new Error('guest_required')
            remember({ kind: 'link', subject })
            const result = await auth.linkIdentity({ provider: 'google', options: { redirectTo, queryParams: { prompt: 'select_account' } } })
            if (result.error) return inspect({ rejected: true })
            return { status: 'link-pending', identity: identity(user), message: 'Complete Google consent.' }
        },
        cancelLink() {
            if (attempt()?.kind !== 'link') throw new Error('no_link_attempt')
            return inspect({ abandoned: true })
        },
        async saveProfile(subject, profile) {
            const user = await requireUser(subject)
            unwrap(await auth.updateUser({ data: profileMetadata(profile, user) }))
            const next = await requireUser(subject)
            return { status: 'ready', identity: identity(next) }
        },
        async refresh() {
            if (attempt()) return inspect()
            unwrap(await auth.refreshSession())
            return inspect()
        },
        async signOut(subject) {
            await requireUser(subject)
            unwrap(await auth.signOut({ scope: 'local' }))
            return inspect()
        },
        subscribe(callback) {
            // Supabase auth event callbacks must not await another auth call.
            const { data: { subscription } } = auth.onAuthStateChange(() => callback())
            return () => subscription.unsubscribe()
        },
        // Token stays inside the adapter and is sent only to the same-origin room API.
        roomsAvailable: typeof roomFetch === 'function',
        async roomRequest(subject, input) {
            return withRoomDeadline(async signal => {
                if (!roomFetch || attempt()) throw new Error('FORBIDDEN')
                const { session } = unwrap(await auth.getSession())
                if (signal.aborted) throw new Error('TEMPORARY_UNAVAILABLE')
                const token = session?.access_token
                if (!token) throw new Error('UNAUTHENTICATED')
                const { user } = unwrap(await auth.getUser(token))
                if (signal.aborted) throw new Error('TEMPORARY_UNAVAILABLE')
                if (!user || user.id !== subject || attempt()) throw new Error('UNAUTHENTICATED')
                const response = await roomFetch('/api/private-rooms', {
                    method: 'POST', redirect: 'error', cache: 'no-store', credentials: 'omit', signal,
                    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                    body: JSON.stringify(input),
                })
                const data = await response.json()
                if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'TEMPORARY_UNAVAILABLE')
                if (input.action === 'history') {
                    const history = data?.history
                    if (!history || history.matchId !== input.matchId || !Number.isSafeInteger(history.revision) ||
                        history.revision < 0 || !Array.isArray(history.events) || history.events.length > 50 ||
                        (history.nextBeforeRevision !== null && (!Number.isSafeInteger(history.nextBeforeRevision) || history.nextBeforeRevision < 1)))
                        throw new Error('TEMPORARY_UNAVAILABLE')
                } else if (!data || !Object.hasOwn(data, 'room')) throw new Error('TEMPORARY_UNAVAILABLE')
                return data
            })
        },
        allowLinking,
    }
}
