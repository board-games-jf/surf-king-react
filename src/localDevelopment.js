// The production build must never offer or mount offline play.
export function isLocalDevelopment(env = process.env, location = window.location) {
    return env.NODE_ENV === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
}
