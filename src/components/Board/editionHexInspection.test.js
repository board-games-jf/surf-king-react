import { setup, canManeuver, classicMovementCost, canClassicDropIn } from '../../game/SurfKingGame'
import { classicCardOptions } from '../../game/editionPresentation'
import { getClassicHexInspection, getClassicHexCommand, getEditionHexInspection } from './editionHexInspection'
import { getR1HexActions } from './r1HexActions'
import { setupAdaptiveR1, setupR1 } from '../../game/r1/SurfKingR1'

const context = n => ({ numPlayers: n, currentPlayer: '0', phase: 'phaseB', numMoves: 0, random: { Number: () => 0, Shuffle: a => a.slice(), D6: () => 6 } })
function fixture(n) {
    const ctx = context(n)
    const G = setup(ctx)
    G.currentMove = 'maneuver'
    G.turn = 2
    const place = (id, to) => {
        const p = G.players[id]
        G.cells[p.cellPosition].player = undefined
        p.cellPosition = to
        G.cells[to].player = p
    }
    place(0, 15)
    place(1, 23)
    return { G, ctx, place }
}

test.each([2,3,4,5,6,7])('Classic inspector matches legal actions on all cells (%i players)', n => {
    const { G, ctx, place } = fixture(n)
    for (const phase of ['phaseA', 'phaseB']) {
        ctx.phase = phase
        for (const [move, selected] of [['maneuver', null], ['drop_in', null], ['use_card', { cardPos: 0, card: { Name: 'Jumping' } }]]) {
            G.currentMove = move
            G.players[0].cards = [{ Name: 'Jumping', Category: 'Action' }]
            for (let id = 0; id < 53; id++) {
                const { info, options } = getClassicHexInspection(G, ctx, id, selected)
                expect(info.capacity).toBe(1)
                expect(info.energyCap).toBe(4)
                const legal = move === 'maneuver' ? canManeuver(G, ctx, 15, id) :
                    move === 'drop_in' ? phase !== 'phaseA' && canClassicDropIn(G, ctx, id) : classicCardOptions(G, ctx, 0).cellIds.includes(id)
                expect(options.length > 0).toBe(legal)
                if (legal) expect(getClassicHexCommand(G, ctx, id, selected, options[0].key)).toEqual(
                    move === 'maneuver' ? { move: 'maneuver', args: [15, id] } :
                    move === 'drop_in' ? { move: 'dropIn', args: [id] } : { move: 'useCard', args: [0, [id]] })
            }
        }
    }
    ctx.phase = 'phaseB'
    G.currentMove = 'drop_in'
    place(1, 22)
    const option = getClassicHexInspection(G, ctx, 22).options[0]
    expect(option.detail).toContain('4 attack dice vs 4 defense dice')
    expect(option.confirmLabel).toBe('Confirm Drop In')
    expect(option.odds).toBeUndefined()
    G.players[1].activeCard = [{ Name: 'Hang loose' }]
    expect(getClassicHexCommand(G, ctx, 22, null, option.key)).toBeNull()
})

test('Classic costs, fallen swaps, Island and blocking Stone remain edition-specific', () => {
    const { G, ctx, place } = fixture(2)
    G.players[0].energy = 1
    expect(classicMovementCost(G, ctx, 15, 22)).toBe(1)
    expect(getClassicHexInspection(G, ctx, 22).info.risk).toBeTruthy()
    G.cells[22].obstacle = { Name: 'Island' }
    expect(getClassicHexInspection(G, ctx, 22).info.risk).toBeNull()
    G.cells[22].obstacle = { Name: 'Stone' }
    expect(getClassicHexInspection(G, ctx, 22).options).toEqual([])
    expect(getClassicHexInspection(G, ctx, 22).info.entry).toContain('Blocks movement')
    delete G.cells[22].obstacle
    G.players[0].activeCard = [{ Name: 'Bottled water' }]
    expect(classicMovementCost(G, ctx, 15, 22)).toBe(0)
    expect(getClassicHexInspection(G, ctx, 22).options[0].cost).toBe('Free')
    G.players[0].activeCard = []
    place(1, 22)
    G.players[1].energy = 0
    G.players[1].fellOffTheBoard = G.turn
    expect(classicMovementCost(G, ctx, 15, 22)).toBe(0)
    expect(getClassicHexInspection(G, ctx, 22).options[0].detail).toBe('Swap with fallen surfer')
})

test('Classic confirmation rejects stale selection and phase changes', () => {
    const { G, ctx } = fixture(2)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Jumping', Category: 'Action' }]
    const selection = { cardPos: 0, card: G.players[0].cards[0] }
    expect(getClassicHexCommand(G, ctx, 28, selection, 'card')).toEqual({ move: 'useCard', args: [0, [28]] })
    G.players[0].cards[0] = { Name: 'Stone', Category: 'Obstacle' }
    expect(getClassicHexCommand(G, ctx, 27, selection, 'card')).toBeNull()
    G.currentMove = 'maneuver'
    expect(getClassicHexCommand(G, ctx, 28, selection, 'card')).toBeNull()
})

test.each([2,3,4,5,6,7])('R1 inspection delegates unchanged actions for %i players', n => {
    const ctx = context(n)
    for (const init of [setupR1, setupAdaptiveR1]) {
        const G = init(ctx)
        for (let id = 0; id < 53; id++) {
            const result = getEditionHexInspection(G, ctx, id)
            if (G.activeCellIds && !G.activeCellIds.includes(id)) expect(result).toBeNull()
            else expect(result.options).toEqual(getR1HexActions(G, ctx, id))
        }
    }
})
