import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, r1CardTargets, r1MoveTargets, MAX_ENERGY } from '../r1/SurfKingR1'
import { INVALID_MOVE } from 'boardgame.io/core'
import { r1DecisionView, controllerFor, SOLO_EXAMPLE } from './controllers'
import { chooseR1BotAction } from './r1Policy'

function fixture(definition, numPlayers, seed) {
    let state = seed, end = false
    const number = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    const ctx = { numPlayers, random: {
        Number: number, D6: () => 1 + Math.floor(number() * 6),
        Shuffle: items => {
            const a = items.slice()
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(number() * (i + 1))
                ;[a[i], a[j]] = [a[j], a[i]]
            }
            return a
        },
    }, events: { endTurn: () => { end = true } } }
    const G = definition.setup(ctx)
    ctx.currentPlayer = String(definition.turn.order.first(G))
    definition.turn.onBegin(G, ctx)
    return { G, ctx, advance: command => {
        expect(definition.moves[command.move](G, ctx, ...command.args)).not.toBe(INVALID_MOVE)
        if (end && G.winner == null) {
            end = false
            ctx.currentPlayer = String(definition.turn.order.next(G))
            definition.turn.onBegin(G, ctx)
        }
    } }
}

test('controller configuration preserves unspecified human slots', () => {
    expect(SOLO_EXAMPLE).toEqual(['human', 'medium', 'easy', 'hard'])
    expect(controllerFor(undefined, '0')).toBe('human')
    expect(controllerFor(SOLO_EXAMPLE, '1')).toBe('medium')
})

test('decision snapshot does not expose the deck, RNG or other hands', () => {
    const { G, ctx } = fixture(SurfKingR1Adaptive, 4, 42)
    const opponent = Object.keys(G.players).find(id => id !== ctx.currentPlayer)
    const view = r1DecisionView(G, ctx)
    expect(view.G.deck).toBeUndefined()
    expect(view.ctx.random).toBeUndefined()
    expect(view.G.players[opponent].cards).toEqual([])
    expect(view.G.players[ctx.currentPlayer].cards).toHaveLength(G.players[ctx.currentPlayer].cards.length)
    const action = chooseR1BotAction(view.G, view.ctx, 'hard')
    G.players[opponent].cards = [{ Name: 'Tsunami' }]
    G.deck.reverse()
    const changed = r1DecisionView(G, ctx)
    expect(chooseR1BotAction(changed.G, changed.ctx, 'hard')).toEqual(action)
})

describe.each([SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft])('$name bot policy', definition => {
    test.each([2, 3, 4, 5, 6, 7])('completes a seeded %i-player match using valid commands', n => {
        const seed = n * 8971 + 31
        const { G, ctx, advance } = fixture(definition, n, seed)
        for (let i = 0; i < 600 && G.winner == null; i++) {
            const level = ['easy', 'medium', 'hard'][(Number(ctx.currentPlayer) + 1) % 3]
            const view = r1DecisionView(G, ctx)
            const action = chooseR1BotAction(view.G, view.ctx, level)
            expect(action).not.toBeNull()
            expect(chooseR1BotAction(view.G, view.ctx, level)).toEqual(action)
            advance(action)
        }
        expect(G.winner).not.toBeNull()
    })
})

test('reconsiders a legal repeated Drop In after a damaging roll', () => {
    const { G, ctx } = fixture(SurfKingR1, 3, 81)
    ctx.currentPlayer = '0'
    G.turn = 3
    G.currentMove = 'maneuver'
    Object.assign(G.players[0], { cellPosition: 15, energy: 5, cards: [] })
    Object.assign(G.players[1], { cellPosition: 22, energy: 1, activeCard: [] })
    Object.assign(G.players[2], { cellPosition: 21, energy: 1, activeCard: [] })
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const view = r1DecisionView(G, ctx)
    const action = chooseR1BotAction(view.G, view.ctx, 'hard')
    expect(action.move).toBe('dropIn')
    expect([1, 2]).toContain(action.args[2])
    expect(action.args[1]).toBeGreaterThan(0)
})

test.each(['swap_card', 'swap_attack'])('bot reuses legal combat and pass after conquest (%s)', phase => {
    const { G, ctx } = fixture(SurfKingR1, 3, 81)
    ctx.currentPlayer = '0'
    G.turn = 3
    G.currentMove = phase
    G.moved = true
    Object.assign(G.players[0], { cellPosition: 15, energy: 5, cards: [] })
    Object.assign(G.players[1], { cellPosition: 22, energy: 1, activeCard: [] })
    Object.assign(G.players[2], { cellPosition: 21, energy: 1, activeCard: [] })
    const view = r1DecisionView(G, ctx)
    const action = chooseR1BotAction(view.G, view.ctx, 'hard')
    expect(action.move).toBe('dropIn')
    expect([1, 2]).toContain(action.args[2])
    G.players[0].energy = 1
    const exhausted = r1DecisionView(G, ctx)
    expect(chooseR1BotAction(exhausted.G, exhausted.ctx, 'hard')).toEqual({ move: 'pass', args: [] })
})


test.each(['current_first', 'current_second'])('bots only select movement during Surf Current (%s)', phase => {
    const { G, ctx } = fixture(SurfKingR1, 3, 81)
    ctx.currentPlayer = '0'
    G.turn = 3
    G.currentMove = phase
    G.moved = phase === 'current_second'
    Object.assign(G.players[0], { cellPosition: 15, energy: 5, cards: [] })
    Object.assign(G.players[1], { cellPosition: 22, energy: 1, activeCard: [] })
    Object.assign(G.players[2], { cellPosition: 21, energy: 1, activeCard: [] })
    const view = r1DecisionView(G, ctx)
    for (const level of ['easy', 'medium', 'hard']) {
        expect(chooseR1BotAction(view.G, view.ctx, level).move).toBe('maneuver')
    }
})


describe.each([SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft])('$name card conservation', definition => {
    const levels = ['easy', 'medium', 'hard']
    function islandFixture(energy, target) {
        const { G, ctx } = fixture(definition, 3, 81)
        ctx.currentPlayer = '0'
        G.turn = 3
        G.currentMove = 'use_card'
        G.moved = false
        G.winner = null
        G.draft = null
        for (const cell of G.cells) cell.obstacle = { Name: 'Stone' }
        for (const [id, cellPosition] of [[0, 16], [1, 1], [2, 2]]) {
            Object.assign(G.players[id], { cellPosition, energy: id === 0 ? energy : 2, activeCard: [],
                cards: id === 0 ? [{ Name: 'Island' }] : [] })
        }
        G.cells[target].obstacle = undefined
        return { G, ctx }
    }

    test.each(levels)('%s keeps an island when only a backward placement is available', level => {
        const { G, ctx } = islandFixture(2, 9)
        expect(r1CardTargets(G, ctx, 0)).toEqual([9])
        expect(r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx)).toContain(9)
        const view = r1DecisionView(G, ctx)
        expect(chooseR1BotAction(view.G, view.ctx, level).move).not.toBe('useCard')
    })

    test.each(levels)('%s does not spend an island at full energy', level => {
        const { G, ctx } = islandFixture(MAX_ENERGY, 23)
        expect(r1CardTargets(G, ctx, 0)).toEqual([23])
        const view = r1DecisionView(G, ctx)
        expect(chooseR1BotAction(view.G, view.ctx, level).move).not.toBe('useCard')
    })

    test.each(levels)('%s can place a forward island and actually enter it', level => {
        let placements = 0
        for (let round = 2; round <= 30; round++) {
            const { G, ctx } = islandFixture(1, 23)
            G.turn = round
            const view = r1DecisionView(G, ctx)
            const before = JSON.stringify(view)
            const action = chooseR1BotAction(view.G, view.ctx, level)
            expect(JSON.stringify(view)).toBe(before)
            if (action.move !== 'useCard') continue
            expect(action.args).toEqual([0, 23])
            expect(definition.moves.useCard(G, ctx, ...action.args)).not.toBe(INVALID_MOVE)
            const after = r1DecisionView(G, ctx)
            const next = chooseR1BotAction(after.G, after.ctx, level)
            expect(next).toEqual({ move: 'maneuver', args: [23] })
            expect(definition.moves.maneuver(G, ctx, ...next.args)).not.toBe(INVALID_MOVE)
            expect(G.players[0].cellPosition).toBe(23)
            expect(G.players[0].energy).toBe(3)
            placements++
        }
        expect(placements).toBeGreaterThan(0)
    })

    test.each(levels)('%s keeps defensive and harmful cards without a relevant target', level => {
        const { G, ctx } = islandFixture(2, 30)
        G.players[0].cellPosition = 23
        G.players[0].cards = [{ Name: 'Amulet' }, { Name: 'Storm' }, { Name: 'Stone' }]
        const view = r1DecisionView(G, ctx)
        expect(chooseR1BotAction(view.G, view.ctx, level).move).not.toBe('useCard')
    })
})
