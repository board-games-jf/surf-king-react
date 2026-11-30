import { LOCAL_MATCH_KEY, LOCAL_MATCH_SCHEMA, LOCAL_MATCH_RULES, validateLocalMatch,
    localMatchHead, loadLocalMatch, saveLocalMatch, clearLocalMatch } from './localMatchStorage'

const copy = value => JSON.parse(JSON.stringify(value))
const memory = () => {
    const data = new Map()
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
}
function fixture(ruleset = 'adaptive', positions = 'random') {
    const state = {
        G: { ...(ruleset === 'legacy' ? { events: [] } : { ruleset: 'R1' }),
            ...(positions === 'draft' ? { draft: { available: [0, 1], remainingPlayers: [1, 0] } } : {}),
            cells: [{ position: 0 }, { position: 1 }],
            players: { 0: { position: 0, energy: 2, cellPosition: positions === 'draft' ? null : 0, cards: [{ Name: 'Island' }], activeCard: [] },
                1: { position: 1, energy: 2, cellPosition: positions === 'draft' ? null : 1, cards: [], activeCard: [] } },
            order: [0, 1], deck: [{ Name: 'Stone' }], discardedCards: [] },
        ctx: { numPlayers: 2, currentPlayer: '0' }, plugins: { random: { data: { seed: 'test', prngstate: { c: 1, s0: .1, s1: .2, s2: .3 } } } },
        _stateID: 0, _undo: [], _redo: [],
    }
    const next = copy(state)
    next._stateID = 1
    const fork = copy(state)
    fork._stateID = 1
    fork.G.players[0].energy = 1
    const node = (id, parent, state) => ({ id, parent, state, action: { label: 'Action', details: [] } })
    return { schemaVersion: LOCAL_MATCH_SCHEMA, rulesVersion: LOCAL_MATCH_RULES, sessionId: 'session-one', generation: 0,
        match: { ruleset, positions, numPlayers: 2, controllers: ['human', 'hard'] }, viewMode: '2d',
        nodes: [node(0, null, state), node(1, 0, next), node(2, 0, fork)],
        branches: [{ id: 0, name: 'Original', head: 1 }, { id: 1, name: 'Branch 1', head: 2 }], activeBranch: 1 }
}
const token = record => ({ sessionId: record.sessionId, generation: record.generation })

test.each([['legacy', 'random'], ['R1', 'random'], ['adaptive', 'random'], ['adaptive', 'draft']])(
    '%s %s: full JSON record round trips, including RNG and non-original live branch', (ruleset, positions) => {
        const storage = memory(), record = fixture(ruleset, positions)
        expect(loadLocalMatch(storage)).toEqual({ status: 'empty' })
        expect(saveLocalMatch(storage, record)).toEqual({ status: 'ok' })
        const loaded = loadLocalMatch(storage)
        expect(loaded).toEqual({ status: 'ok', record })
        expect(localMatchHead(loaded.record)).toEqual(record.nodes[2])
        expect(localMatchHead(loaded.record).state.plugins.random).toEqual(record.nodes[2].state.plugins.random)
    })

test('rejects invalid topology, invalid setup and absent random plugin data', () => {
    const bad = [
        r => { r.nodes[1].parent = 1 },
        r => { r.nodes[2].id = 1 },
        r => { r.branches[1].head = 99 },
        r => { r.activeBranch = 99 },
        r => { r.nodes[0].state.plugins.random = {} },
        r => { r.match.controllers = ['human'] },
        r => { r.match.ruleset = 'unknown' },
        r => { r.nodes[1].state.ctx.numPlayers = 5 },
    ]
    for (const mutate of bad) {
        const record = fixture()
        mutate(record)
        expect(validateLocalMatch(record)).toBe('corrupt')
        expect(saveLocalMatch(memory(), record)).toEqual({ status: 'corrupt' })
    }
})

test('incompatible and corrupt saves are reported and not silently overwritten', () => {
    const storage = memory(), record = fixture()
    for (const [raw, status] of [['{bad', 'corrupt'], [JSON.stringify({ ...record, schemaVersion: 999 }), 'incompatible'],
        [JSON.stringify({ ...record, rulesVersion: 'old' }), 'incompatible']]) {
        storage.setItem(LOCAL_MATCH_KEY, raw)
        expect(loadLocalMatch(storage)).toEqual({ status })
        expect(saveLocalMatch(storage, record)).toEqual({ status: 'conflict' })
        expect(clearLocalMatch(storage, token(record))).toEqual({ status: 'conflict' })
        expect(storage.getItem(LOCAL_MATCH_KEY)).toBe(raw)
    }
})

test('stale callback cannot overwrite a newer generation or a rematch or clear either', () => {
    const storage = memory(), first = fixture()
    expect(saveLocalMatch(storage, first)).toEqual({ status: 'ok' })
    const next = { ...first, generation: 1, viewMode: '3d' }
    expect(saveLocalMatch(storage, next, token(first))).toEqual({ status: 'ok' })
    expect(saveLocalMatch(storage, { ...first, generation: 2 }, token(first))).toEqual({ status: 'conflict' })
    expect(clearLocalMatch(storage, token(first))).toEqual({ status: 'conflict' })
    const rematch = { ...first, sessionId: 'session-two' }
    expect(saveLocalMatch(storage, rematch, token(next))).toEqual({ status: 'ok' })
    expect(saveLocalMatch(storage, { ...next, generation: 2 }, token(next))).toEqual({ status: 'conflict' })
    expect(clearLocalMatch(storage, token(next))).toEqual({ status: 'conflict' })
    expect(loadLocalMatch(storage)).toEqual({ status: 'ok', record: rematch })
    expect(clearLocalMatch(storage, token(rematch))).toEqual({ status: 'ok' })
    expect(loadLocalMatch(storage)).toEqual({ status: 'empty' })
})

test('storage access and quota failures do not claim a save or erase the preceding record', () => {
    const storage = memory(), record = fixture()
    expect(saveLocalMatch(storage, record)).toEqual({ status: 'ok' })
    const denied = { ...storage, getItem: () => { throw Error('denied') } }
    expect(loadLocalMatch(denied)).toEqual({ status: 'unavailable' })
    expect(saveLocalMatch(denied, record)).toEqual({ status: 'unavailable' })
    const quota = { ...storage, setItem: () => { throw Error('quota') }, removeItem: () => { throw Error('denied') } }
    expect(saveLocalMatch(quota, { ...record, generation: 1 }, token(record))).toEqual({ status: 'write-failed' })
    expect(clearLocalMatch(quota, token(record))).toEqual({ status: 'write-failed' })
    expect(loadLocalMatch(storage)).toEqual({ status: 'ok', record })
})
