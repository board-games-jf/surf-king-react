// Local-only persistence port. Full history is private browser data, never an
// online match credential, authoritative server snapshot, or public projection.
export const LOCAL_MATCH_KEY = 'surf-king:active-local-match'
export const LOCAL_MATCH_SCHEMA = 1
// Increment this alongside incompatible engine-state changes before enabling saves.
export const LOCAL_MATCH_RULES = 'surf-king-local-1'

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const integer = value => Number.isSafeInteger(value) && value >= 0
const id = value => typeof value === 'string' && value.length > 0 && value.length <= 128
const seat = (value, n) => (typeof value === 'number' || typeof value === 'string') &&
    /^[0-6]$/.test(String(value)) && Number(value) < n
const levels = ['human', 'easy', 'medium', 'hard']

function validSetup(match) {
    return object(match) && Number.isInteger(match.numPlayers) && match.numPlayers >= 2 && match.numPlayers <= 7 &&
        ['legacy', 'R1', 'adaptive'].includes(match.ruleset) &&
        (match.positions === 'random' || (match.ruleset === 'adaptive' && match.positions === 'draft')) &&
        (match.controllers === undefined || (Array.isArray(match.controllers) &&
            match.controllers.length === match.numPlayers && match.controllers.every(level => levels.includes(level))))
}

// Structural compatibility gate, not a proof of legal gameplay or an exhaustive
// engine schema. Real serialized engine restoration is a separate integration gate.
function validState(state, match) {
    if (!object(state) || !integer(state._stateID) || !object(state.G) || !object(state.ctx) ||
        !object(state.plugins) || !object(state.plugins.random?.data) ||
        typeof state.plugins.random.data.seed !== 'string' ||
        !Array.isArray(state._undo) || !Array.isArray(state._redo)) return false
    const { G, ctx } = state
    const n = match.numPlayers
    if (ctx.numPlayers !== n || !seat(ctx.currentPlayer, n) ||
        (match.ruleset === 'legacy' ? G.ruleset === 'R1' || !Array.isArray(G.events) : G.ruleset !== 'R1') ||
        !Array.isArray(G.cells) || !G.cells.length || !object(G.players) ||
        Object.keys(G.players).length !== n || !Array.isArray(G.deck) || !Array.isArray(G.discardedCards) ||
        !Array.isArray(G.order) || G.order.length !== n || new Set(G.order.map(String)).size !== n ||
        !G.order.every(value => seat(value, n))) return false
    return Array.from({ length: n }, (_, i) => G.players[i]).every((p, i) =>
        object(p) && Number(p.position) === i && Number.isFinite(p.energy) &&
        (p.cellPosition === null ? Boolean(G.draft) : integer(p.cellPosition) && p.cellPosition < G.cells.length) &&
        Array.isArray(p.cards) && Array.isArray(p.activeCard))
}

export function validateLocalMatch(record) {
    if (!object(record)) return 'corrupt'
    if (record.schemaVersion !== LOCAL_MATCH_SCHEMA || record.rulesVersion !== LOCAL_MATCH_RULES) return 'incompatible'
    if (!id(record.sessionId) || !integer(record.generation) || !validSetup(record.match) ||
        (record.viewerPlayerId != null && !seat(record.viewerPlayerId, record.match.numPlayers)) ||
        !['2d', '3d'].includes(record.viewMode) || !Array.isArray(record.nodes) || !record.nodes.length ||
        !Array.isArray(record.branches) || !record.branches.length || !integer(record.activeBranch)) return 'corrupt'
    const nodeIds = new Set()
    for (const node of record.nodes) {
        if (!object(node) || !integer(node.id) || nodeIds.has(node.id) ||
            (nodeIds.size === 0 ? node.id !== 0 || node.parent !== null : !nodeIds.has(node.parent) || node.id <= node.parent) ||
            !validState(node.state, record.match) || !object(node.action) ||
            typeof node.action.label !== 'string' || !Array.isArray(node.action.details)) return 'corrupt'
        nodeIds.add(node.id)
    }
    const branchIds = new Set()
    for (const branch of record.branches) {
        if (!object(branch) || !integer(branch.id) || branchIds.has(branch.id) ||
            !nodeIds.has(branch.head) || typeof branch.name !== 'string') return 'corrupt'
        branchIds.add(branch.id)
    }
    return branchIds.has(0) && branchIds.has(record.activeBranch) ? 'ok' : 'corrupt'
}

export function localMatchHead(record) {
    const branch = record.branches.find(item => item.id === record.activeBranch)
    return record.nodes.find(item => item.id === branch?.head)
}

export function loadLocalMatch(storage) {
    let raw
    try { raw = storage.getItem(LOCAL_MATCH_KEY) } catch { return { status: 'unavailable' } }
    if (raw === null) return { status: 'empty' }
    try {
        const record = JSON.parse(raw)
        const status = validateLocalMatch(record)
        return status === 'ok' ? { status, record } : { status }
    } catch { return { status: 'corrupt' } }
}

function matchesExpected(current, expected) {
    return expected === null ? current.status === 'empty' :
        current.status === 'ok' && object(expected) && current.record.sessionId === expected.sessionId &&
        current.record.generation === expected.generation
}

// Compare before writing to reject obsolete same-tab callbacks. localStorage is
// NOT an atomic cross-tab transaction; the lifecycle integration must handle that.
export function saveLocalMatch(storage, record, expected = null) {
    const status = validateLocalMatch(record)
    if (status !== 'ok') return { status }
    const current = loadLocalMatch(storage)
    if (current.status === 'unavailable') return current
    if (!matchesExpected(current, expected)) return { status: 'conflict' }
    if (expected === null ? record.generation !== 0 :
        record.sessionId === expected.sessionId ? record.generation !== expected.generation + 1 : record.generation !== 0) {
        return { status: 'conflict' }
    }
    let raw
    try {
        raw = JSON.stringify(record)
        if (validateLocalMatch(JSON.parse(raw)) !== 'ok') return { status: 'corrupt' }
    } catch { return { status: 'corrupt' } }
    try { storage.setItem(LOCAL_MATCH_KEY, raw) } catch { return { status: 'write-failed' } }
    return { status: 'ok' }
}

// Only call after explicit leave/rematch confirmation. Never erase corrupt or
// incompatible data silently; explicit recovery UI is a later integration step.
export function clearLocalMatch(storage, expected) {
    const current = loadLocalMatch(storage)
    if (current.status === 'unavailable') return current
    if (current.status !== 'ok' || !matchesExpected(current, expected)) return { status: 'conflict' }
    try { storage.removeItem(LOCAL_MATCH_KEY) } catch { return { status: 'write-failed' } }
    return { status: 'ok' }
}

// Explicit recovery only. Never remove a compatible record even if another
// tab replaced the unreadable save while the recovery screen was open.
export function discardUnreadableMatch(storage, expectedStatus) {
    if (!['corrupt', 'incompatible'].includes(expectedStatus)) return { status: 'conflict' }
    const current = loadLocalMatch(storage)
    if (current.status === 'unavailable') return current
    if (current.status !== expectedStatus) return { status: 'conflict' }
    try { storage.removeItem(LOCAL_MATCH_KEY) } catch { return { status: 'write-failed' } }
    return { status: 'ok' }
}
