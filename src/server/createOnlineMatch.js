import { Client } from 'boardgame.io/client'
import { resolveGameDefinition } from '../game/editionPresentation'
import { legalR1Intents, projectR1Gameplay } from './r1OnlineContract'

const clone = value => JSON.parse(JSON.stringify(value))
const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }

// R1 variants share the same engine contract. Classic and bots stay gated
// until their respective server presentation and execution adapters exist.
export function supportsOnlineMatch(setup) {
    return ((setup.ruleset === 'adaptive' && ['random', 'draft'].includes(setup.positions)) ||
        (setup.ruleset === 'R1' && setup.positions === 'random')) &&
        Number.isInteger(setup.numPlayers) && setup.numPlayers >= 2 && setup.numPlayers <= 7 &&
        setup.controllers?.length === setup.numPlayers &&
        setup.controllers.every(controller => controller === 'human')
}

export function createOnlineMatch({ setup, id, seed, commit = () => {} }) {
    if (!supportsOnlineMatch(setup)) fail('MATCH_UNAVAILABLE')
    const game = { ...resolveGameDefinition(setup), seed }
    function run(previous, intent) {
        const client = Client({ game, numPlayers: setup.numPlayers, debug: false })
        try {
            client.start()
            if (previous) client.store.dispatch({ type: 'RESET', state: clone(previous), clientOnly: true })
            if (intent) client.moves[intent.type](...intent.args)
            return clone(client.store.getState())
        } finally { client.stop() }
    }

    let record = { state: run(), receipts: [], events: [] }
    if (!Number.isInteger(record.state._stateID)) fail('MATCH_UNAVAILABLE')
    commit(record)

    const view = seat => {
        const { state } = record
        const { G, ctx } = state
        const draft = G.draft
        const legalIntents = legalR1Intents(G, ctx, seat)
        return {
            id, revision: state._stateID, viewerSeat: seat, protocolVersion: 1,
            stage: draft ? 'draft' : 'gameplay',
            currentPlayer: Number(ctx.currentPlayer),
            moveNames: [...new Set(legalIntents.map(intent => intent.type))],
            legalIntents,
            state: draft ? {
                G: {
                    draft: { available: draft.available.slice(), remainingPlayers: draft.remainingPlayers.slice() },
                    order: G.order.slice(), activeCellIds: G.activeCellIds.slice(),
                    cells: G.cells.map(cell => ({ obstacle: cell.obstacle ? { Name: cell.obstacle.Name } : null })),
                    players: Object.fromEntries(Object.entries(G.players).map(([key, p]) => [key, {
                        position: p.position, cellPosition: p.cellPosition,
                    }])),
                },
                ctx: { currentPlayer: ctx.currentPlayer },
            } : projectR1Gameplay(state, seat),
        }
    }

    function submit(seat, input) {
        if (!input || input.matchId !== id || input.protocolVersion !== 1 ||
            Object.keys(input).sort().join(',') !== 'commandId,expectedRevision,intent,matchId,protocolVersion' ||
            typeof input.commandId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(input.commandId) ||
            !Number.isInteger(input.expectedRevision) ||
            !input.intent || Object.keys(input.intent).sort().join(',') !== 'args,type' ||
            typeof input.intent.type !== 'string' || !Array.isArray(input.intent.args) ||
            input.intent.args.length > 3 || input.intent.args.some(arg => !Number.isInteger(arg) && typeof arg !== 'boolean')) fail('INVALID_ACTION')
        const { commandId, expectedRevision, intent } = input
        const key = JSON.stringify([intent.type, intent.args])
        const previous = record.receipts.find(receipt => receipt.seat === seat && receipt.commandId === commandId)
        if (previous) {
            if (previous.expectedRevision !== expectedRevision || previous.key !== key) fail('COMMAND_CONFLICT')
            return view(seat)
        }
        const { state } = record
        if (state._stateID !== expectedRevision) fail('STALE_REVISION')
        if (String(state.ctx.currentPlayer) !== String(seat)) fail('FORBIDDEN')
        if (!legalR1Intents(state.G, state.ctx, seat).some(allowed => JSON.stringify([allowed.type, allowed.args]) === key)) fail('INVALID_ACTION')
        // Bound memory use for the local preview. Never evict receipts mid-match.
        if (record.receipts.length >= 10000) fail('ROOM_LIMIT')
        const candidate = run(state, intent)
        if (candidate._stateID <= state._stateID) fail('INVALID_ACTION')
        const next = {
            state: candidate,
            receipts: [...record.receipts, { seat, commandId, expectedRevision, key }],
            // Store only public action identity here, never a private hand index.
            events: [...record.events, { revision: candidate._stateID, seat, type: intent.type }],
        }
        commit(next)
        record = next
        return view(seat)
    }
    return { id, view, submit }
}
