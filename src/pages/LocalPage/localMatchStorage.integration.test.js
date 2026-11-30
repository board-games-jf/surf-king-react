import { Client } from 'boardgame.io/client'
import { resolveGameDefinition } from '../../game/editionPresentation'
import { classicDecisionView, r1DecisionView } from '../../game/bots/controllers'
import { chooseClassicBotAction } from '../../game/bots/classicPolicy'
import { chooseR1BotAction } from '../../game/bots/r1Policy'
import { LOCAL_MATCH_SCHEMA, LOCAL_MATCH_RULES, localMatchHead, loadLocalMatch, saveLocalMatch } from './localMatchStorage'

const json = value => JSON.parse(JSON.stringify(value))
const setups = [['legacy', 'random'], ['R1', 'random'], ['adaptive', 'random'], ['adaptive', 'draft']]
const cases = setups.flatMap(([ruleset, positions]) => [2, 4, 7].map(n => [ruleset, positions, n]))

function command(state) {
    const classic = state.G.ruleset !== 'R1'
    const view = (classic ? classicDecisionView : r1DecisionView)(state.G, state.ctx)
    return (classic ? chooseClassicBotAction : chooseR1BotAction)(view.G, view.ctx, 'medium')
}

test.each(cases)('%s / %s / %i players: JSON restore through the actual boardgame.io client preserves legal continuation', (ruleset, positions, numPlayers) => {
    const match = { ruleset, positions, numPlayers }
    const game = { ...resolveGameDefinition(match), seed: 'local-storage-' + ruleset + positions + numPlayers }
    const original = Client({ game, numPlayers, debug: false })
    const resumed = Client({ game, numPlayers, debug: false })
    let raw = null
    const storage = { getItem: () => raw, setItem: (_, value) => { raw = value } }
    original.start()
    resumed.start()
    try {
        const nodes = []
        const append = () => {
            const id = nodes.length
            nodes.push({ id, parent: id === 0 ? null : id - 1, state: original.store.getState(),
                action: { label: 'Test action', details: [] } })
        }
        append()
        // Save a real noninitial snapshot, including a partial draft when possible.
        const first = command(original.store.getState())
        expect(first).not.toBeNull()
        original.moves[first.move](...first.args)
        expect(original.store.getState()._stateID).toBeGreaterThan(nodes[0].state._stateID)
        append()
        const record = { schemaVersion: LOCAL_MATCH_SCHEMA, rulesVersion: LOCAL_MATCH_RULES,
            sessionId: 'test-' + ruleset + positions + numPlayers, generation: 0, match, viewMode: '2d',
            nodes, branches: [{ id: 0, head: 1, name: 'Original' }], activeBranch: 0 }
        expect(saveLocalMatch(storage, record)).toEqual({ status: 'ok' })
        const loaded = loadLocalMatch(storage)
        expect(loaded.status).toBe('ok')
        const restored = localMatchHead(loaded.record).state
        // Same RESET mechanism used by the existing local history fork.
        resumed.store.dispatch({ type: 'RESET', state: restored, clientOnly: true })
        expect(json(resumed.store.getState())).toEqual(json(original.store.getState()))
        // The bots provide deterministic legal intents; this is a persistence
        // characterization, not difficulty or complete-match acceptance.
        let advanced = 0
        for (let i = 0; i < 12; i++) {
            const before = original.store.getState()
            if (before.ctx.gameover || before.G.winner != null) break
            const move = command(before)
            expect(move).not.toBeNull()
            expect(command(resumed.store.getState())).toEqual(move)
            original.moves[move.move](...move.args)
            resumed.moves[move.move](...move.args)
            expect(original.store.getState()._stateID).toBeGreaterThan(before._stateID)
            expect(json(resumed.store.getState())).toEqual(json(original.store.getState()))
            expect(resumed.store.getState().plugins.random).toEqual(original.store.getState().plugins.random)
            advanced++
        }
        expect(advanced).toBeGreaterThan(0)
    } finally {
        original.stop()
        resumed.stop()
    }
})

test.each(setups)('%s / %s: characterize full seven-player history size and terminal restore', (ruleset, positions) => {
    const match = { ruleset, positions, numPlayers: 7 }
    const game = { ...resolveGameDefinition(match), seed: 'history-size-' + ruleset + positions }
    const client = Client({ game, numPlayers: 7, debug: false })
    const resumed = Client({ game, numPlayers: 7, debug: false })
    const nodes = []
    let raw = null
    const storage = { getItem: () => raw, setItem: (_, value) => { raw = value } }
    client.start()
    resumed.start()
    try {
        for (let count = 0; count <= 900; count++) {
            const state = client.store.getState()
            nodes.push({ id: count, parent: count ? count - 1 : null, state, action: { label: 'Test action', details: [] } })
            if (state.ctx.gameover || state.G.winner != null) break
            const move = command(state)
            expect(move).not.toBeNull()
            client.moves[move.move](...move.args)
            expect(client.store.getState()._stateID).toBeGreaterThan(state._stateID)
        }
        const terminal = nodes[nodes.length - 1].state
        expect(Boolean(terminal.ctx.gameover || terminal.G.winner != null)).toBe(true)
        const record = { schemaVersion: LOCAL_MATCH_SCHEMA, rulesVersion: LOCAL_MATCH_RULES,
            sessionId: 'full-history-' + ruleset + positions, generation: 0, match, viewMode: '3d',
            nodes, branches: [{ id: 0, head: nodes.length - 1, name: 'Original' }], activeBranch: 0 }
        expect(saveLocalMatch(storage, record)).toEqual({ status: 'ok' })
        // A measured payload, not a promise that a browser has this capacity.
        console.info('Local full history size:', ruleset, positions, nodes.length, raw.length, 'UTF-16 code units')
        const loaded = loadLocalMatch(storage).record
        expect(loaded.nodes).toHaveLength(nodes.length)
        resumed.store.dispatch({ type: 'RESET', state: localMatchHead(loaded).state, clientOnly: true })
        expect(json(resumed.store.getState())).toEqual(json(terminal))
    } finally {
        client.stop()
        resumed.stop()
    }
}, 30000)
