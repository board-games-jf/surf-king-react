export const BOT_LEVELS = ['easy', 'medium', 'hard']
export const SOLO_EXAMPLE = ['human', 'medium', 'easy', 'hard']
export const isBot = value => BOT_LEVELS.includes(value)
export const controllerFor = (controllers, id) => isBot(controllers?.[id]) ? controllers[id] : 'human'
export const botLabel = value => isBot(value) ? value[0].toUpperCase() + value.slice(1) + ' bot' : 'Human'

// Only the acting hand and public facts cross the decision boundary.
// Keep the shape required by existing read-only rule queries, not the full match.
export function r1DecisionView(G, ctx) {
    return {
        G: {
            ruleset: G.ruleset, boardSize: G.boardSize, activeCellIds: G.activeCellIds,
            format: G.format, turn: G.turn, currentMove: G.currentMove, moved: G.moved,
            winner: G.winner, draft: G.draft, pendingSwap: G.pendingSwap,
            dropResult: G.dropResult,
            cells: G.cells.map(c => ({ position: c.position, obstacle: c.obstacle && { Name: c.obstacle.Name } })),
            players: Object.fromEntries(Object.entries(G.players).map(([id, p]) => [id, {
                position: p.position, cellPosition: p.cellPosition, energy: p.energy,
                activeCard: p.activeCard.map(c => ({ Name: c.Name })),
                cards: String(id) === String(ctx.currentPlayer) ? p.cards.map(c => ({ Name: c.Name })) : [],
            }])),
        },
        ctx: { currentPlayer: ctx.currentPlayer, gameover: ctx.gameover },
    }
}

// A transport can execute this same command locally or on an authoritative server.
// Never dispatch a command calculated for a stale snapshot, including a history fork.
export function dispatchBotCommand(client, expected, command) {
    if (!command || client.store.getState() !== expected || expected.ctx.gameover || expected.G.winner != null) return false
    const move = client.moves[command.move]
    if (typeof move !== 'function') return false
    move(...command.args)
    return client.store.getState()._stateID !== expected._stateID
}
