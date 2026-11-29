import { Client } from 'boardgame.io/client'
import { SurfKingGame, setup, canManeuver } from './SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, setupR1, setupAdaptiveR1, setupStrategicDraftR1, r1MoveTargets } from './r1/SurfKingR1'
import { resolveGameDefinition, editionMoveTargets, editionWinner, editionRoundOrder, editionEnergyCap, normalizeHistoryArgs } from './editionPresentation'

const context = n => ({ numPlayers: n, currentPlayer: '0', phase: 'phaseA',
    random: { Number: () => .3, Shuffle: a => a.slice(), D6: () => 6 } })

test.each([2,3,4,5,6,7])('edition projection preserves each engine for %i players', n => {
    const ctx = context(n)
    const classic = setup(ctx)
    expect(resolveGameDefinition({ ruleset: 'legacy' })).toBe(SurfKingGame)
    expect(editionEnergyCap(classic)).toBe(4)
    expect(editionMoveTargets(classic, ctx)).toEqual(classic.cells.flatMap((_, id) => canManeuver(classic, ctx, 0, id) ? [id] : []))
    expect(editionRoundOrder(classic, ctx).map(p => p.id)).toEqual(classic.order)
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
        expect(editionRoundOrder(G, ctx).map(p => p.id)).toEqual(G.order)
    }
})

test('Classic move and card arguments retain their own authoritative target', () => {
    const ctx = context(2), G = setup(ctx)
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
    } finally { client.stop() }
})
