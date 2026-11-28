import { useEffect, useState } from 'react'
import { controllerFor, isBot, r1DecisionView } from '../../game/bots/controllers'
import { dispatchBotCommand } from './localBotTransport'
import { chooseR1BotAction } from '../../game/bots/r1Policy'

// A local scheduling adapter only. The policy is synchronous and transport-independent.
export default function useLocalBots(client, game, controllers, paused, fast) {
    const [error, setError] = useState(null)
    useEffect(() => {
        if (paused || !game || game.ctx.gameover || game.G.winner != null) return
        const level = controllerFor(controllers, game.ctx.currentPlayer)
        if (!isBot(level)) return
        const expected = client.store.getState()
        const delay = fast ? 220 : game.G.currentMove === 'draft' ? 700 :
            game.G.dropResult ? 1500 : game.G.cycloneTravelEvent ? 1850 : 1100
        const timer = setTimeout(() => {
            if (client.store.getState() !== expected) return
            const view = r1DecisionView(expected.G, expected.ctx)
            const command = chooseR1BotAction(view.G, view.ctx, level)
            if (!dispatchBotCommand(client, expected, command)) setError(expected)
        }, delay)
        return () => clearTimeout(timer)
    }, [client, game, controllers, paused, fast])
    return error !== null && client.store.getState() === error
}
