import { INVALID_MOVE } from 'boardgame.io/core'
import { SurfKingR1StrategicDraft } from '../r1/SurfKingR1'
import { r1DecisionView, BOT_LEVELS } from './controllers'
import { chooseR1BotAction } from './r1Policy'
import { draftRouteMetrics, chooseR1DraftAction } from './r1DraftPolicy'

function draftFixture(numPlayers, number) {
    const definition = SurfKingR1StrategicDraft
    const ctx = { numPlayers, random: {
        Number: () => number, D6: () => 6, Shuffle: values => values.slice(),
    }, events: { endTurn: jest.fn() } }
    const G = definition.setup(ctx)
    ctx.currentPlayer = String(definition.turn.order.first(G))
    definition.turn.onBegin(G, ctx)
    return { G, ctx, definition }
}

test('five-player start distances conceal different safe route counts', () => {
    const { G } = draftFixture(5, 0)
    const routes = draftRouteMetrics(G)
    const ids = [1, 2, 4, 5, 6]
    expect(ids.map(routes.distance)).toEqual([7, 7, 7, 7, 7])
    expect(ids.map(routes.shortestPaths)).toEqual([1, 1, 7, 14, 7])
    expect(ids.map(routes.safeShortestPaths)).toEqual([0, 0, 3, 6, 3])
    expect(routes.safeDistance(1)).toBeGreaterThan(7)
    expect(routes.safeDistance(5)).toBe(7)
})

test.each(BOT_LEVELS)('%s prefers a safe route over an equally short shark route', level => {
    const { G, ctx } = draftFixture(5, 0)
    const view = r1DecisionView(G, ctx)
    view.G.draft.available = [1, 5]
    expect(chooseR1BotAction(view.G, view.ctx, level)).toEqual({ move: 'chooseStart', args: [5] })
    view.G.draft.available.reverse()
    expect(chooseR1BotAction(view.G, view.ctx, level)).toEqual({ move: 'chooseStart', args: [5] })
})

test.each([2, 3, 4, 5, 6, 7])('all levels complete a legal deterministic %i-seat draft', n => {
    for (const level of BOT_LEVELS) for (const number of [0, .9]) {
        const { G, ctx, definition } = draftFixture(n, number)
        const initial = Object.values(G.players).map(p => ({ energy: p.energy, cards: p.cards.slice() }))
        const available = G.draft.available.slice()
        for (let i = 0; i < n - 1; i++) {
            const view = r1DecisionView(G, ctx)
            const before = JSON.stringify(view)
            const action = chooseR1BotAction(view.G, view.ctx, level)
            expect(action.move).toBe('chooseStart')
            expect(view.G.draft.available).toContain(action.args[0])
            expect(chooseR1DraftAction(view.G, view.ctx, level)).toEqual(action)
            expect(JSON.stringify(view)).toBe(before)
            expect(chooseR1DraftAction(view.G, { currentPlayer: String(G.order[0]) }, level)).toBeNull()
            const reordered = { ...view.G, draft: { ...view.G.draft, available: view.G.draft.available.slice().reverse() } }
            expect(chooseR1DraftAction(reordered, view.ctx, level)).toEqual(action)
            expect(definition.moves.chooseStart(G, ctx, ...action.args)).not.toBe(INVALID_MOVE)
            ctx.currentPlayer = String(definition.turn.order.next(G))
            definition.turn.onBegin(G, ctx)
        }
        expect(G.draft).toBeNull()
        expect(G.turn).toBe(1)
        expect(ctx.currentPlayer).toBe(String(G.order[0]))
        expect(Object.values(G.players).map(p => p.cellPosition).sort((a, b) => a - b)).toEqual(available)
        expect(Object.values(G.players).map(p => ({ energy: p.energy, cards: p.cards }))).toEqual(initial)
    }
})

test('draft decision ignores hidden hands and deck, and rejects non-bot or terminal calls', () => {
    const { G, ctx } = draftFixture(5, 0)
    const first = r1DecisionView(G, ctx)
    const action = chooseR1BotAction(first.G, first.ctx, 'hard')
    G.players[G.order[0]].cards = [{ Name: 'Jumping' }]
    G.deck.reverse()
    const next = r1DecisionView(G, ctx)
    expect(chooseR1BotAction(next.G, next.ctx, 'hard')).toEqual(action)
    expect(chooseR1DraftAction(next.G, next.ctx, 'human')).toBeNull()
    expect(chooseR1DraftAction(next.G, { ...next.ctx, gameover: true }, 'hard')).toBeNull()
})
