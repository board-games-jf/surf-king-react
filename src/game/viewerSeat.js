import { controllerFor, isBot } from './bots/controllers'

// A single human owns their seat. Hot-seat follows the active human; during a
// bot turn use the preceding human in initiative order. Online supplies its
// authenticated seat explicitly rather than deriving it from the turn.
export function resolveLocalViewerSeat(G, ctx, controllers) {
    const ids = Object.keys(G?.players || {})
    const humans = ids.filter(id => !isBot(controllerFor(controllers, id)))
    if (!humans.length) return null
    const current = String(ctx?.currentPlayer)
    if (humans.includes(current)) return Number(current)
    if (humans.length === 1) return Number(humans[0])
    const order = (G.order || ids).map(String)
    const slot = order.indexOf(current)
    if (slot >= 0) {
        for (let offset = 1; offset <= order.length; offset++) {
            const id = order[(slot - offset + order.length) % order.length]
            if (humans.includes(id)) return Number(id)
        }
    }
    return Number(humans[0])
}
