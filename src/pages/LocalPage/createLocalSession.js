import { Client } from 'boardgame.io/client'
import { controllerFor, isBot } from '../../game/bots/controllers'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import { localMatchHead } from './localMatchStorage'
import { dispatchBotCommand } from './localBotTransport'

// Full engine snapshots and restore are local-only; they are not online projections.
export const restoreState = (client, state) => client.store.dispatch({ type: 'RESET', state, clientOnly: true })

export function createLocalSession({ gameDefinition, numPlayers, initialRecord }) {
    const client = Client({ game: gameDefinition, numPlayers, debug: false })
    if (initialRecord) restoreState(client, localMatchHead(initialRecord).state)
    const disabledMoves = Object.fromEntries(Object.keys(client.moves).map(key => [key, () => {}]))
    return {
        getSnapshot: () => client.store.getState(),
        getPresentation: () => client.getState(),
        subscribe: listener => client.subscribe(listener),
        start: () => client.start(),
        stop: () => client.stop(),
        restore: state => restoreState(client, state),
        dispatchBot: (expected, command) => dispatchBotCommand(client, expected, command),
        viewerSeat: (state, controllers) => resolveLocalViewerSeat(state.G, state.ctx, controllers),
        movesFor: (expected, controllers, locked) => {
            if (locked) return disabledMoves
            if (!controllers?.some(isBot)) return client.moves
            return Object.fromEntries(Object.entries(client.moves).map(([key, move]) => [key, (...args) => {
                if (client.store.getState() === expected && !isBot(controllerFor(controllers, expected.ctx.currentPlayer))) move(...args)
            }]))
        },
    }
}
