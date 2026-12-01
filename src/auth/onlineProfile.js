// Cosmetic metadata is editable by the user. Never use it for authorization.
export const PROFILE_KEY = 'surf_king_profile'
export const MAX_NICKNAME = 40

export function normalizeNickname(value) {
    return typeof value === 'string' ? value.trim().replace(/\s+/gu, ' ').slice(0, MAX_NICKNAME) : ''
}

function googleIdentity(user) {
    const identity = user.identities?.find(item => item.provider === 'google')
    if (!identity) return {}
    // Provider data is preferred; Supabase may also expose initial fields in user metadata.
    return { ...user.user_metadata, ...identity.identity_data }
}

export function googlePhoto(user) {
    const identity = googleIdentity(user)
    const value = identity.picture || identity.avatar_url
    if (typeof value !== 'string') return null
    try {
        const url = new URL(value)
        // Do not fetch arbitrary user-controlled external avatar URLs.
        if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
            (url.hostname === 'googleusercontent.com' || url.hostname.endsWith('.googleusercontent.com'))) {
            return url.href
        }
    } catch { /* Invalid metadata falls back to the local avatar. */ }
    return null
}

export function readProfile(user) {
    const identity = googleIdentity(user)
    const stored = user.user_metadata?.[PROFILE_KEY]
    const existing = stored && typeof stored === 'object' && !Array.isArray(stored)
    const photo = googlePhoto(user)
    const nickname = existing
        ? normalizeNickname(stored.nickname)
        : normalizeNickname(user.is_anonymous ? user.user_metadata?.nickname : identity.full_name || identity.name)
    const avatar = existing ? (stored.avatar === 'google' && photo ? 'google' : 'default') : photo ? 'google' : 'default'
    return { nickname, avatar, photo, saved: Boolean(existing && nickname) }
}

export function profileMetadata(profile, user) {
    const nickname = normalizeNickname(profile.nickname)
    if (!nickname) throw new Error('nickname_required')
    if (profile.avatar !== 'default' && (profile.avatar !== 'google' || !googlePhoto(user))) {
        throw new Error('invalid_avatar')
    }
    return { [PROFILE_KEY]: { nickname, avatar: profile.avatar } }
}
