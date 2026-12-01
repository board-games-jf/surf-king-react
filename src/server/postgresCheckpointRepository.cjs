// Candidate PostgreSQL adapter. Inject a dedicated, server-only query executor
// (e.g. a bound pool.query). No connection string, SDK key or browser import.
const TABLE = 'surf_king_private.online_checkpoint'
const MAX_BYTES = 8 * 1024 * 1024
const fail = () => { throw Object.assign(new Error('STORAGE_UNAVAILABLE'), { roomCode: 'TEMPORARY_UNAVAILABLE' }) }
function generation(value) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) fail()
    const parsed = Number(value)
    if (!Number.isSafeInteger(parsed) || parsed < 0) fail()
    return parsed
}
function encode(checkpoint) {
    if (checkpoint?.schemaVersion !== 1 || !Array.isArray(checkpoint.rooms) || checkpoint.rooms.length > 64) fail()
    let json
    try { json = JSON.stringify(checkpoint) } catch { fail() }
    if (!json || Buffer.byteLength(json, 'utf8') > MAX_BYTES) fail()
    return json
}
function createPostgresCheckpointRepository({ query }) {
    if (typeof query !== 'function') fail()
    async function execute(sql, params) {
        try {
            const result = await query(sql, params)
            if (!Array.isArray(result?.rows)) fail()
            return result.rows
        } catch { fail() } // Do not leak driver errors, connection info or state.
    }
    return {
        async load() {
            const rows = await execute('SELECT generation, checkpoint FROM ' + TABLE + ' WHERE singleton = true', [])
            if (rows.length !== 1) fail() // Missing row is not a new game universe.
            const checkpoint = rows[0].checkpoint
            encode(checkpoint)
            return { generation: generation(rows[0].generation), checkpoint: JSON.parse(JSON.stringify(checkpoint)) }
        },
        async compareAndSwap(expected, checkpoint) {
            const previous = generation(expected)
            if (previous === Number.MAX_SAFE_INTEGER) fail()
            const json = encode(checkpoint)
            // The input is already encoded JSON text. A text parameter prevents
            // drivers that infer JSONB from the cast from serializing it twice.
            const rows = await execute('UPDATE ' + TABLE +
                ' SET generation = generation + 1, checkpoint = $2::text::jsonb' +
                ' WHERE singleton = true AND generation = $1::bigint RETURNING generation',
            [previous, json])
            if (rows.length === 0) return false
            if (rows.length !== 1 || generation(rows[0].generation) !== previous + 1) fail()
            return true
        },
    }
}
module.exports = { createPostgresCheckpointRepository }
