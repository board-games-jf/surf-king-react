import { Client } from 'boardgame.io/client'
import { resolveGameDefinition } from '../game/editionPresentation'

const clone = value => JSON.parse(JSON.stringify(value))
const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }

// Explicit first playable online slice. Full gameplay needs its own scoped
// presentation/legality contract; do not send a complete engine snapshot.
export function supportsDraftMatch(setup) {
    return setup.ruleset === 'adaptive' && setup.positions === 'draft' &&
        setup.controllers?.length === setup.numPlayers &&
        setup.controllers.every(controller => controller === 'human')
}

export function createDraftMatch({ setup, id, seed, commit = () => {} }) {
    if (!supportsDraftMatch(setup)) fail('MATCH_UNAVAILABLE')
    const game = { ...resolveGameDefinition(setup), seed }
    function run(previous, intent) {
        const client = Client({ game, numPlayers: setup.numPlayers, debug: false })
        try {
            client.start()
            if (previous) client.store.dispatch({ type: 'RESET', state: clone(previous), clientOnly: true })
            if (intent) client.moves.chooseStart(intent.args[0])
            return clone(client.store.getState())
        } finally { client.stop() }
    }

    let record = { state: run(), receipts: [], events: [] }
    if (!record.state.G?.draft || !Number.isInteger(record.state._stateID)) fail('MATCH_UNAVAILABLE')
    // Initialization/commit errors leave the room unchanged.
    commit(record)

    const view = seat => {
        const { state } = record
        const { G, ctx } = state
        const draft = G.draft
        return {
            id, revision: state._stateID, viewerSeat: seat,
            stage: draft ? 'draft' : 'gameplay-pending',
            currentPlayer: Number(ctx.currentPlayer),
            moveNames: draft && String(seat) === String(ctx.currentPlayer) ? ['chooseStart'] : [],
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
            } : null,
        }
    }

    function submit(seat, input) {
        if (!input || input.matchId !== id ||
            typeof input.commandId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(input.commandId) ||
            !Number.isInteger(input.expectedRevision) ||
            !input.intent || Object.keys(input.intent).sort().join(',') !== 'args,type' ||
            input.intent.type !== 'chooseStart' || !Array.isArray(input.intent.args) ||
            input.intent.args.length !== 1 || !Number.isInteger(input.intent.args[0])) fail('INVALID_ACTION')
        const { commandId, expectedRevision, intent } = input
        const previous = record.receipts.find(receipt => receipt.seat === seat && receipt.commandId === commandId)
        if (previous) {
            if (previous.expectedRevision !== expectedRevision || previous.target !== intent.args[0]) fail('COMMAND_CONFLICT')
            return view(seat)
        }
        const { state } = record
        if (state._stateID !== expectedRevision) fail('STALE_REVISION')
        if (!state.G.draft) fail('MATCH_UNAVAILABLE')
        if (String(state.ctx.currentPlayer) !== String(seat)) fail('FORBIDDEN')
        if (!state.G.draft.available.includes(intent.args[0])) fail('INVALID_ACTION')
        const candidate = run(state, intent)
        if (candidate._stateID <= state._stateID) fail('INVALID_ACTION')
        const next = {
            state: candidate,
            receipts: [...record.receipts, { seat, commandId, expectedRevision, target: intent.args[0] }],
            events: [...record.events, { revision: candidate._stateID, seat, type: 'chooseStart', target: intent.args[0] }],
        }
        // Single-process synchronous commit boundary; no durability claim.
        commit(next)
        record = next
        return view(seat)
    }
    return { id, view, submit }
}
