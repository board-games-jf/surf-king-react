import { Client } from 'boardgame.io/client'
import { SurfKingGame, setup, canManeuver } from './SurfKingGame'
import {
    SurfKingR1,
    SurfKingR1Adaptive,
    SurfKingR1StrategicDraft,
    setupR1,
    setupAdaptiveR1,
    setupStrategicDraftR1,
    beginR1Turn,
    r1CardPlayable,
    useR1Card,
    r1MoveTargets,
} from './r1/SurfKingR1'
import {
    resolveGameDefinition,
    editionMoveTargets,
    editionWinner,
    editionRoundOrder,
    editionEnergyCap,
    normalizeHistoryArgs,
} from './editionPresentation'

const context = (n) => ({
    numPlayers: n,
    currentPlayer: '0',
    phase: 'phaseA',
    random: { Number: () => 0.3, Shuffle: (a) => a.slice(), D6: () => 6 },
})

test.each([2, 3, 4, 5, 6, 7])('edition projection preserves each engine for %i players', (n) => {
    const ctx = context(n)
    const classic = setup(ctx)
    expect(resolveGameDefinition({ ruleset: 'legacy' })).toBe(SurfKingGame)
    expect(editionEnergyCap(classic)).toBe(4)
    expect(editionMoveTargets(classic, ctx)).toEqual(
        classic.cells.flatMap((_, id) => (canManeuver(classic, ctx, 0, id) ? [id] : []))
    )
    expect(editionRoundOrder(classic, ctx).map((p) => p.id)).toEqual(classic.order)
    expect(editionWinner(classic)).toBeNull()
    for (const [ruleset, positions, definition, init] of [
        ['R1', 'random', SurfKingR1, setupR1],
        ['adaptive', 'random', SurfKingR1Adaptive, setupAdaptiveR1],
        ['adaptive', 'draft', SurfKingR1StrategicDraft, setupStrategicDraftR1],
    ]) {
        const G = init(ctx)
        expect(resolveGameDefinition({ ruleset, positions })).toBe(definition)
        expect(editionEnergyCap(G)).toBe(5)
        expect(editionMoveTargets(G, ctx)).toEqual(r1MoveTargets(G, ctx))
        expect(editionRoundOrder(G, ctx).map((p) => p.id)).toEqual(G.order)
    }
})

test('Classic move and card arguments retain their own authoritative target', () => {
    const ctx = context(2),
        G = setup(ctx)
    G.players[0].cards = [{ Name: 'Sunburn' }]
    expect(normalizeHistoryArgs('maneuver', [0, 7], { G, ctx })).toEqual([7])
    expect(normalizeHistoryArgs('useCard', [0, [1]], { G, ctx })).toEqual([0, 1, 1])
    expect(normalizeHistoryArgs('dropIn', [1], { G, ctx })).toEqual([1, undefined, 1])
    expect(normalizeHistoryArgs('maneuver', [7], { G: { ruleset: 'R1' }, ctx })).toEqual([7])
})

test('Classic real client restores random plugin state when replaying a draw', () => {
    const client = Client({ game: { ...SurfKingGame, seed: 'classic-replay' }, numPlayers: 2, debug: false })
    client.start()
    try {
        const before = client.store.getState()
        const from = before.G.players[before.ctx.currentPlayer].cellPosition
        const to = editionMoveTargets(before.G, before.ctx)[0]
        client.moves.maneuver(from, to)
        const after = client.store.getState()
        expect(after._stateID).toBeGreaterThan(before._stateID)
        client.store.dispatch({ type: 'RESET', state: before, clientOnly: true })
        client.moves.maneuver(from, to)
        expect(client.store.getState().G).toEqual(after.G)
        expect(client.store.getState().plugins.random).toEqual(after.plugins.random)
    } finally {
        client.stop()
    }
})

test('Classic draws at the start of the second turn of each player', () => {
    const client = Client({ game: { ...SurfKingGame, seed: 'classic-turn-draw' }, numPlayers: 2, debug: false })
    client.start()
    try {
        const initial = client.store.getState()
        expect(Object.values(initial.G.players).map((p) => p.cards.length)).toEqual([2, 2])
        for (let i = 0; i < 2; i++) {
            const state = client.store.getState()
            const player = state.G.players[state.ctx.currentPlayer]
            client.moves.maneuver(player.cellPosition, editionMoveTargets(state.G, state.ctx)[0])
        }
        const second = client.store.getState()
        expect(second.ctx.phase).toBe('phaseB')
        expect(second.G.players[second.ctx.currentPlayer].cards).toHaveLength(3)
        expect(second.G.players[1 - Number(second.ctx.currentPlayer)].cards).toHaveLength(2)
    } finally {
        client.stop()
    }
})

test.each([
    ['Fixed', setupR1],
    ['Dynamic', setupAdaptiveR1],
    ['Draft', setupStrategicDraftR1],
])('%s draws only from the second gameplay round, including while fallen', (_, setupGame) => {
    const ctx = context(2)
    const G = setupGame(ctx)
    const player = G.players[ctx.currentPlayer]
    const before = player.cards.length
    if (G.currentMove === 'draft') {
        beginR1Turn(G, ctx)
        expect(player.cards).toHaveLength(before)
        G.currentMove = 'use_card'
    }
    beginR1Turn(G, ctx)
    expect(player.cards).toHaveLength(before)
    G.turn = 2
    player.energy = 0
    beginR1Turn(G, ctx)
    expect(player.cards).toHaveLength(before + 1)
    expect(G.currentMove).toBe('recover')
})


test.each([
    ['Fixed', setupR1],
    ['Dynamic', setupAdaptiveR1],
    ['Draft', setupStrategicDraftR1],
])('%s can immediately use a drawn recovery card when fallen', (_, setupGame) => {
    const ctx = context(2)
    const G = setupGame(ctx)
    const player = G.players[ctx.currentPlayer]
    const floatIndex = G.deck.findIndex(card => card.Name === 'Lifeguard float')
    G.deck.push(...G.deck.splice(floatIndex, 1))
    G.currentMove = 'use_card'
    G.turn = 2
    player.energy = 0
    player.fellOffTheBoard = 1
    beginR1Turn(G, ctx)
    const index = player.cards.length - 1
    expect(player.cards[index].Name).toBe('Lifeguard float')
    expect(r1CardPlayable(G, ctx, index)).toBe(true)
    expect(useR1Card(G, ctx, index)).toBeUndefined()
    expect(player.energy).toBe(3)
    expect(player.fellOffTheBoard).toBe(-1)
    expect(G.currentMove).toBe('maneuver')
})
