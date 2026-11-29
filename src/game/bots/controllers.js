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
            ruleset: G.ruleset, boardSize: G.boardSize, activeCellIds: G.activeCellIds?.slice(),
            format: G.format, turn: G.turn, currentMove: G.currentMove, moved: G.moved,
            winner: G.winner, draft: G.draft && { available: [...G.draft.available], remainingPlayers: [...G.draft.remainingPlayers] }, pendingSwap: G.pendingSwap && { ...G.pendingSwap },
            dropResult: G.dropResult && { ...G.dropResult }, dropResultSequence: G.dropResultSequence,
            cells: G.cells.map(c => ({ position: c.position, obstacle: c.obstacle && { Name: c.obstacle.Name } })),
            players: Object.fromEntries(Object.entries(G.players).map(([id, p]) => [id, {
                position: p.position, cellPosition: p.cellPosition, energy: p.energy,
                activeCard: p.activeCard.map(c => ({ Name: c.Name })),
                cards: String(id) === String(ctx.currentPlayer) ? p.cards.map(c => ({ Name: c.Name })) : [],
            }])),
        },
        ctx: { currentPlayer: ctx.currentPlayer, gameover: Boolean(ctx.gameover) },
    }
}


// Classic adapter retains public occupancy, status and active effects but never another hand.
export function classicDecisionView(G, ctx) {
    const { G: view } = r1DecisionView(G, ctx)
    view.players = Object.fromEntries(Object.entries(G.players).map(([id, p]) => [id, {
        ...view.players[id], blocked: p.blocked, moved: p.moved, played: p.played,
        fellOffTheBoard: p.fellOffTheBoard,
        activeCard: p.activeCard.map(c => ({ Name: c.Name, CellPosition: c.CellPosition, RemaningTurn: c.RemaningTurn })),
        cards: String(id) === String(ctx.currentPlayer) ? p.cards.map(c => ({ ...c })) : [],
    }]))
    view.cells = G.cells.map(c => ({ position: c.position,
        obstacle: c.obstacle && { ...c.obstacle }, player: c.player && { position: c.player.position } }))
    return { G: view, ctx: { currentPlayer: ctx.currentPlayer, phase: ctx.phase, numMoves: ctx.numMoves, gameover: Boolean(ctx.gameover) } }
}

// Stable variation without touching the gameplay RNG. Difficulty affects judgment, not legal moves.
export function selectBotCommand(options, G, p, level) {
    const spread = level === 'hard' ? .15 : level === 'medium' ? 3.5 : 12
    let best = null, bestScore = -Infinity
    for (const a of options) {
        const key = a.move + ':' + JSON.stringify(a.args)
        let hash = (Math.imul(G.turn + 1, 7919) + p.position * 104729 + p.cellPosition * 31 + p.energy * 17) | 0
        for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
        const score = a.score + spread * ((hash >>> 0) / 4294967296)
        if (score > bestScore) { bestScore = score; best = a }
    }
    return best && { move: best.move, args: best.args }
}

// Candidate forecasts are read-only and use the edition's own legal-action queries.
export function projectBotTerrain(G, to, name, phase) {
    return { ...G, currentMove: phase, cells: G.cells.map((cell, id) => id === to ?
        { ...cell, obstacle: name ? { Name: name } : undefined } : cell) }
}

// Difficulty variation must never resurrect a card with no tactical benefit.
export const worthPlayingCard = (score, alternative) => score > alternative
