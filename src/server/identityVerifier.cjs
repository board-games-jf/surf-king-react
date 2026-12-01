// Reuse the provider verification boundary in development and hosted mode.
function createIdentityVerifier(project, publishableKey, createClient = require('@supabase/supabase-js').createClient) {
    const provider = createClient(project, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    return async function verify(token) {
        const { data, error } = await provider.auth.getUser(token)
        if (error) {
            if ([400, 401, 403].includes(error.status)) return null
            throw new Error('identity_unavailable')
        }
        const user = data?.user
        if (!user || typeof user.id !== 'string' || !user.id ||
            user.aud !== 'authenticated' || typeof user.is_anonymous !== 'boolean') return null
        return { subject: user.id, nickname: user.user_metadata?.surf_king_profile?.nickname }
    }
}
module.exports = { createIdentityVerifier }
