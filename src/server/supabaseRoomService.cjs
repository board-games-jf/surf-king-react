const { readFileSync } = require('node:fs')
const { createSecureContext } = require('node:tls')
const { createPostgresCheckpointRepository } = require('./postgresCheckpointRepository.cjs')
const { createTransactionalRooms } = require('./transactionalRooms.cjs')

const unavailable = () => Object.assign(new Error('Online storage unavailable'), { roomCode: 'TEMPORARY_UNAVAILABLE' })
const invalid = () => { throw new Error('Invalid private database configuration') }

// Server-only configuration. Never use a database URL from browser input,
// privileged postgres credentials or an insecure TLS fallback.
function postgresOptions(env, projectUrl, read = readFileSync) {
    const project = /^https:\/\/([a-z0-9]+)\.supabase\.co$/.exec(projectUrl || '')?.[1]
    const host = env.SURF_KING_DB_HOST || ''
    const user = env.SURF_KING_DB_USER || ''
    const direct = project && host === 'db.' + project + '.supabase.co'
    const pooled = /^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(host)
    if (!project || (!direct && !pooled) ||
        user !== (direct ? 'surf_king_app' : 'surf_king_app.' + project) ||
        !env.SURF_KING_DB_PASSWORD || !env.SURF_KING_DB_CA_FILE) invalid()
    let ca
    try {
        ca = read(env.SURF_KING_DB_CA_FILE)
        if (!ca || !ca.length) invalid()
        createSecureContext({ ca })
    } catch { invalid() }
    return {
        host, port: 5432, database: 'postgres', username: user,
        password: env.SURF_KING_DB_PASSWORD,
        ssl: { ca, rejectUnauthorized: true, servername: host },
        max: 1, prepare: false, connect_timeout: 8, idle_timeout: 20,
        connection: { application_name: 'surf-king-private-rooms', statement_timeout: 8000, lock_timeout: 4000 },
        onnotice: () => {},
    }
}

// SQL client injection keeps the production configuration separate from the
// disposable PostgreSQL fixture. Only the two repository statements are used.
function createPostgresRoomService({ sql, authority }) {
    const repository = createPostgresCheckpointRepository({
        query: async (statement, params) => ({ rows: await sql.unsafe(statement, params, { prepare: false }) }),
    })
    const rooms = createTransactionalRooms({ repository, authority })
    let startup
    let stopped = false
    const start = () => {
        if (stopped) return Promise.reject(unavailable())
        if (!startup) startup = rooms.start().catch(() => { throw unavailable() })
        return startup
    }
    return {
        start,
        async handle(actor, input) {
            await start()
            return rooms.handle(actor, input)
        },
        async stop() {
            if (stopped) return
            stopped = true
            await rooms.stop()
            try { await sql.end({ timeout: 5 }) } catch { throw unavailable() }
        },
    }
}
function createSupabaseRoomService({ env, authority, projectUrl }) {
    const options = postgresOptions(env, projectUrl)
    const postgres = require('postgres')
    return createPostgresRoomService({ sql: postgres(options), authority })
}
module.exports = { postgresOptions, createPostgresRoomService, createSupabaseRoomService }
