import { useEffect, useRef, useState } from 'react'
import { controllerFor, isBot, r1DecisionView, classicDecisionView } from '../../game/bots/controllers'
import { dispatchBotCommand } from './localBotTransport'
import { chooseR1BotAction } from '../../game/bots/r1Policy'
import { chooseClassicBotAction } from '../../game/bots/classicPolicy'

// Presentation timing is separate from policy and gameplay. No game RNG is used.
export function botPresentationDelay(previous, current, fast) {
    if (!previous || previous === current) return 0
    const a = previous.G, b = current.G
    if (fast) return 100
    if (b.cycloneTravelEvent && b.cycloneTravelEvent.id !== a.cycloneTravelEvent?.id) return 1850
    if (b.dropResult && b.dropResult.id !== a.dropResult?.id) return 1500
    if (b.cardVisualEvent && b.cardVisualEvent.id !== a.cardVisualEvent?.id) return 1100
    if (Object.keys(b.players).some(id => b.players[id].cellPosition !== a.players[id]?.cellPosition)) return 1100
    if (Object.keys(b.players).some(id => b.players[id].energy !== a.players[id]?.energy)) return 900
    return 300
}

export default function useLocalBots(client, game, controllers, paused, fast) {
    const [error, setError] = useState(null)
    const [pending, setPending] = useState(null)
    const previous = useRef(null)
    const current = client.store.getState()
    useEffect(() => {
        const expected = client.store.getState()
        const prior = previous.current
        previous.current = expected
        if (paused || !game || expected.ctx.gameover || expected.G.winner != null) return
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
            }, fast ? 80 : command.move === 'dropIn' ? 1100 : 350)
        }, wait)
        return () => { clearTimeout(timer); clearTimeout(actionTimer); setPending(null) }
    }, [client, game, controllers, paused, fast])
    return { error: error === current, pending: !paused && pending?.expected === current ? pending.command : null }
}
