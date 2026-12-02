const net = require('node:net')
const { localRoomConfig } = require('../src/server/localRoomConfig.cjs')
const { postgresOptions } = require('../src/server/supabaseRoomService.cjs')
const { createPostgresCheckpointRepository } = require('../src/server/postgresCheckpointRepository.cjs')

function checkPort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer()
        server.once('error', () => reject(new Error('localhost:3002 unavailable; stop the previous local server.')))
        server.listen({ host: 'localhost', port: 3002, exclusive: true }, () => {
            server.close(error => error ? reject(new Error('Local port check failed.')) : resolve())
        })
    })
}

// Only validate local development and read the existing bounded checkpoint.
// Never initialize a database, write a checkpoint, start bot timers or print
// driver errors, connection settings or stored player data.
async function checkOnlineStart(env, {
    port = checkPort,
    options = postgresOptions,
    connect = settings => require('postgres')(settings),
} = {}) {
    const config = localRoomConfig(env)
    if (!config || env.SURF_KING_ONLINE_STORAGE !== 'postgres' ||
        env.SURF_KING_HOSTED_ROOMS === 'true' || env.REACT_APP_ONLINE_ROOMS_HOSTED === 'true') {
        throw new Error('Configure local online Auth, rooms and PostgreSQL in the ignored development environment.')
    }
    await port()
    let sql
    try {
        sql = connect(options(env, config.project))
        const repository = createPostgresCheckpointRepository({
            query: async (statement, params) => ({ rows: await sql.unsafe(statement, params, { prepare: false }) }),
        })
        await repository.load()
    } catch {
        throw new Error('Durable storage preflight failed; check the dedicated login, trusted CA and existing checkpoint.')
    } finally {
        if (sql) {
            try { await sql.end({ timeout: 5 }) }
            catch { throw new Error('Durable storage connection could not close safely.') }
        }
    }
}

// The standard npm start lifecycle invokes this only for configured durable
// local play. Offline and explicit memory previews retain their normal startup.
function requiresDurablePreflight(env) {
    return env.REACT_APP_ONLINE_ROOMS_PREVIEW === 'true' &&
        env.SURF_KING_ONLINE_STORAGE === 'postgres'
}

async function main() {
    if (Number(process.versions.node.split('.')[0]) < 22) {
        console.error('Node.js 22+ is required.')
        process.exitCode = 1
        return
    }
    process.env.NODE_ENV = 'development'
    try {
        // Use CRA's own dotenv precedence and expansion; do not source env files
        // as shell code or log their contents.
        require('react-scripts/config/env')
    } catch {
        console.error('Development environment unavailable; check installed locked dependencies and private configuration.')
        process.exitCode = 1
        return
    }
    try {
        if (!requiresDurablePreflight(process.env)) return
        await checkOnlineStart(process.env)
        console.log('Local online durable storage preflight passed.')
    } catch (error) {
        console.error(error.message)
        process.exitCode = 1
    }
}

if (require.main === module) main()
module.exports = { checkOnlineStart, requiresDurablePreflight }
