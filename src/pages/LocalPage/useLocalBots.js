import { useEffect, useRef, useState } from 'react'
import { controllerFor, isBot, r1DecisionView, classicDecisionView } from '../../game/bots/controllers'
import { dispatchBotCommand } from './localBotTransport'
import { chooseR1BotAction } from '../../game/bots/r1Policy'
import { chooseClassicBotAction } from '../../game/bots/classicPolicy'

import { DICE_ROLL_MS, botPresentationDelay } from '../../game/actionPresentationTiming'

export default function useLocalBots(client, game, controllers, paused, fast, terrainBusy = false) {
    const [error, setError] = useState(null)
    const [pending, setPending] = useState(null)
    const previous = useRef(null)
    const current = client.store.getState()
    useEffect(() => {
        const expected = client.store.getState()
        const prior = previous.current
        previous.current = expected
        if (paused || (!fast && terrainBusy) || !game || expected.ctx.gameover || expected.G.winner != null) return
        const level = controllerFor(controllers, expected.ctx.currentPlayer)
        if (!isBot(level)) return
        const classic = expected.G.ruleset !== 'R1'
        const view = classic ? classicDecisionView(expected.G, expected.ctx) : r1DecisionView(expected.G, expected.ctx)
        const command = (classic ? chooseClassicBotAction : chooseR1BotAction)(view.G, view.ctx, level)
        if (!command) { setError(expected); return }
        const variation = ((expected._stateID * 137 + Number(expected.ctx.currentPlayer) * 83) % 450)
        const wait = Math.max(botPresentationDelay(prior, expected, fast), fast ? 180 : 550 + variation)
        let actionTimer
        const timer = setTimeout(() => {
            if (client.store.getState() !== expected) return
            // The same dice overlay as a human is shown before dispatch, not a fake result.
            setPending({ expected, command })
            actionTimer = setTimeout(() => {
                if (client.store.getState() !== expected) return
                try {
                    if (!dispatchBotCommand(client, expected, command)) setError(expected)
                } catch (e) { setError(expected) }
                setPending(null)
            }, fast ? 80 : command.move === 'dropIn' ? DICE_ROLL_MS : 350)
        }, wait)
        return () => { clearTimeout(timer); clearTimeout(actionTimer); setPending(null) }
    }, [client, game, controllers, paused, fast, terrainBusy])
    return { error: error === current, pending: !paused && pending?.expected === current ? pending.command : null }
}
