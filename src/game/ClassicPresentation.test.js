import { setup, maneuver, canClassicDropIn, classicCardOptions, useCard, dropIn } from './SurfKingGame'
import { INVALID_MOVE } from 'boardgame.io/core'
import { classicTargetHighlight } from './editionPresentation'
import { createPublicMapSnapshot } from '../map/contract/createPublicMapSnapshot'

function fixture(numPlayers = 2) {
    const ctx = { numPlayers, currentPlayer: '0', phase: 'phaseB', numMoves: 0,
        random: { Number: () => 0 }, events: { endTurn: jest.fn() } }
    const G = setup(ctx)
    function place(id, to) {
        const p = G.players[id]
        G.cells[p.cellPosition].player = undefined
        p.cellPosition = to
        G.cells[to].player = p
    }
    place(0, 15)
    place(1, 23)
    G.turn = 2
    return { G, ctx, place }
}

test.each([2,3,4,5,6,7])('Classic shares authoritative highlights, not R1 restrictions (%i players)', n => {
    const { G, ctx, place } = fixture(n)
    place(1, 22)
    G.currentMove = 'drop_in'
    expect(canClassicDropIn(G, ctx, 22)).toBe(true)
    expect(classicTargetHighlight(G, ctx, null).cellIds).toContain(22)
    G.players[1].activeCard = [{ Name: 'Hang loose' }]
    expect(canClassicDropIn(G, ctx, 22)).toBe(false)
    expect(dropIn(G, ctx, 22)).toBe(INVALID_MOVE)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Jumping', Category: 'Action' }]
    const jump = classicCardOptions(G, ctx, 0)
    expect(jump.cellIds).toContain(28)
    expect(classicTargetHighlight(G, ctx, { cardPos: 0 }).cellIds).toEqual(jump.cellIds)
    useCard(G, ctx, 0, [28])
    expect(G.cells[28].obstacle).toBeUndefined()
    expect(G.players[0].cellPosition).toBe(15)
    expect(G.cycloneTravelEvent).toBeUndefined()
    G.players[0].cards = [{ Name: 'Stone', Category: 'Obstacle' }]
    expect(classicCardOptions(G, ctx, 0).cellIds).not.toContain(22)
    G.players[0].activeCard = [{ Name: 'Stone', RemaningTurn: 2 }]
    expect(classicCardOptions(G, ctx, 0).available).toBe(false)
})

test.each([1,2,3,4])('Classic Cyclone and Shark record actual extra energy loss at %i energy', energy => {
    const { G, ctx } = fixture()
    G.currentMove = 'maneuver'
    G.players[0].energy = energy
    G.cells[22].obstacle = { Name: 'Cyclone' }
    G.cells[29].obstacle = { Name: 'Shark' }
    maneuver(G, ctx, 15, 22)
    expect(G.players[0].cellPosition).toBe(29)
    expect(G.players[0].energy).toBe(Math.max(0, energy - 3))
    expect(G.classicTerrainEvents.map(e => e.source)).toEqual(['Cyclone','Shark'])
    expect(G.classicTerrainEvents[1].amount).toBe(Math.min(2, energy - 1))
    const snapshot = createPublicMapSnapshot(G, ctx)
    expect(snapshot.cycloneTravelEvent).toMatchObject({ playerId: 0, from: 15, via: 22, to: 29 })
    expect(snapshot.terrainEnergyEvent).toEqual(G.terrainEnergyEvent)
    expect(snapshot.terrainEnergyEvent).not.toBe(G.terrainEnergyEvent)
})

test('Classic chained redirect keeps the complete history and final authoritative landing', () => {
    const { G, ctx } = fixture()
    G.currentMove = 'maneuver'
    G.cells[22].obstacle = { Name: 'Cyclone' }
    G.cells[29].obstacle = { Name: 'Cyclone' }
    G.cells[36].obstacle = { Name: 'Island' }
    maneuver(G, ctx, 15, 22)
    expect(G.players[0].cellPosition).toBe(36)
    expect(G.players[0].energy).toBe(4)
    expect(G.classicTerrainEvents.map(e => e.source)).toEqual(['Cyclone','Cyclone','Island'])
    expect(G.classicTerrainEvents[2].amount).toBe(1)
    expect(G.cycloneTravelEvent).toMatchObject({ from: 15, via: 22, to: 36 })
})
