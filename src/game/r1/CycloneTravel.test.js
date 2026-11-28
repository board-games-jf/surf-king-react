import { setupAdaptiveR1, r1Neighbors, r1MoveTargets, r1Maneuver, useR1Card } from './SurfKingR1'

function fixture(n = 2) {
    const ctx = { numPlayers: n, currentPlayer: '0', random: {
        Number: () => 0, Shuffle: values => values.slice(), D6: () => 6,
    }, events: { endTurn: jest.fn() } }
    const G = setupAdaptiveR1(ctx)
    G.currentMove = 'maneuver'
    G.players[0].cellPosition = 8
    const via = r1MoveTargets(G, ctx).find(id => id >= 7 && id < 49 && !G.cells[id].obstacle)
    const to = r1Neighbors(via, G).find(id => id !== 8)
    G.cells[via].obstacle = { Name: 'Cyclone' }
    return { G, ctx, via, to }
}

test('a real redirect records the chosen route before destination terrain resolves', () => {
    const { G, ctx, via, to } = fixture()
    G.cells[to].obstacle = { Name: 'Shark' }
    r1Maneuver(G, ctx, via)
    expect(G.cycloneTravelEvent).toEqual({ id: 1, playerId: 0, from: 8, via, to })
    expect(G.players[0].cellPosition).toBe(to)
    expect(G.players[0].energy).toBe(0)
    expect(G.terrainEnergyEvent.source).toBe('Shark')
    expect(ctx.events.endTurn).toHaveBeenCalledTimes(1)
})

test('Jumping bypasses Cyclone without emitting a travel cue', () => {
    const { G, ctx, via } = fixture()
    G.currentMove = 'use_card'
    const card = G.deck.splice(G.deck.findIndex(c => c.Name === 'Jumping'), 1)[0]
    G.players[0].cards.push(card)
    useR1Card(G, ctx, G.players[0].cards.length - 1, via)
    expect(G.players[0].cellPosition).toBe(via)
    expect(G.cycloneTravelEvent).toBeUndefined()
})

test('a second Cyclone at the destination does not chain in the same step', () => {
    const { G, ctx, via, to } = fixture()
    G.cells[to].obstacle = { Name: 'Cyclone' }
    r1Maneuver(G, ctx, via)
    expect(G.players[0].cellPosition).toBe(to)
    expect(G.cycloneTravelEvent).toEqual({ id: 1, playerId: 0, from: 8, via, to })
})

test('a later actual redirect increments the presentation sequence', () => {
    const { G, ctx, via, to } = fixture()
    G.cycloneTravelEvent = { id: 4, playerId: 1, from: 2, via: 8, to: 15 }
    r1Maneuver(G, ctx, via)
    expect(G.cycloneTravelEvent).toEqual({ id: 5, playerId: 0, from: 8, via, to })
})
