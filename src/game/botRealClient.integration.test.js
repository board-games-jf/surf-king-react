import { Client } from 'boardgame.io/client'
import { resolveGameDefinition } from './editionPresentation'
import { BOT_LEVELS, classicDecisionView, r1DecisionView } from './bots/controllers'
import { chooseClassicBotAction } from './bots/classicPolicy'
import { chooseR1BotAction } from './bots/r1Policy'
import { dispatchBotCommand } from '../pages/LocalPage/localBotTransport'

const setups = [['legacy', 'random'], ['R1', 'random'], ['adaptive', 'random'], ['adaptive', 'draft']]
const cases = setups.flatMap(([ruleset, positions]) => [
    ...[2, 3, 4, 5, 6, 7].map(count => [ruleset, positions, count, 'mixed']),
    ...BOT_LEVELS.map((level, index) => [ruleset, positions, [2, 4, 7][index], level]),
])

// Existing policy, actual engine and the existing command transport. This is
// legality/completion evidence for bounded seeds, not a balance benchmark.
test.each(cases)('%s / %s / %i seats / %s: real clients complete legal bot matches', (ruleset, positions, numPlayers, configuration) => {
    const definition = resolveGameDefinition({ ruleset, positions })
    const seed = 'real-bot-match-' + ruleset + '-' + positions + '-' + numPlayers + '-' + configuration
    const client = Client({ game: { ...definition, seed }, numPlayers, debug: false })
    client.start()
    try {
        let steps = 0
        while (steps < 900) {
            const state = client.store.getState()
            if (state.ctx.gameover || state.G.winner != null) break
            const actor = String(state.ctx.currentPlayer)
            const classic = state.G.ruleset !== 'R1'
            const view = (classic ? classicDecisionView : r1DecisionView)(state.G, state.ctx)
            const level = configuration === 'mixed' ? BOT_LEVELS[(Number(actor) + numPlayers) % 3] : configuration
            const choose = classic ? chooseClassicBotAction : chooseR1BotAction
            expect(view.G.deck).toBeUndefined()
            expect(view.ctx.random).toBeUndefined()
            for (const [id, player] of Object.entries(view.G.players)) {
                if (id !== actor) expect(player.cards).toEqual([])
                else expect(player.cards).toHaveLength(state.G.players[id].cards.length)
            }
            if (classic) for (const cell of view.G.cells) {
                if (cell.player) expect(cell.player.cards).toBeUndefined()
            }
            const beforeView = JSON.stringify(view)
            const command = choose(view.G, view.ctx, level)
            // Include actionable context if a deterministic seed exposes a defect.
            if (!command) throw Error(seed + ' no command at revision ' + state._stateID + ', phase ' + state.ctx.phase + '/' + state.G.currentMove)
            expect(choose(view.G, view.ctx, level)).toEqual(command)
            expect(JSON.stringify(view)).toBe(beforeView)
            if (!dispatchBotCommand(client, state, command)) throw Error(seed + ' rejected at revision ' + state._stateID + ': ' + JSON.stringify(command))
            expect(client.store.getState()._stateID).toBeGreaterThan(state._stateID)
            expect(dispatchBotCommand(client, state, command)).toBe(false)
            steps++
        }
        const finished = client.store.getState()
        expect(steps).toBeGreaterThan(0)
        if (!finished.ctx.gameover && finished.G.winner == null) throw Error(seed + ' did not finish in 900 accepted commands')
    } finally { client.stop() }
}, 30000)
