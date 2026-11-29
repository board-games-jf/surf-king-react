import { INVALID_MOVE } from 'boardgame.io/core'
import { SurfKingGame, executeCardAction, classicCardOptions, checkAndProcessAnyObstacle, moveToNextHexUnoccupiedByTsunami } from '../SurfKingGame'
import { CardStone, CardJumping, CardCyclone, CardTsunami, CardIsland, CardEnergyX2 } from '../Cards'
import { classicDecisionView } from './controllers'
import { chooseClassicBotAction } from './classicPolicy'

function fixture(n, seed) {
    let state = seed, end = false
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    const ctx = { numPlayers: n, currentPlayer: '0', phase: 'phaseA', numMoves: 0,
        random: { Number: random }, events: { endTurn: () => { end = true } } }
    const G = SurfKingGame.setup(ctx)
    SurfKingGame.phases.phaseA.onBegin(G, ctx)
    const advance = command => {
        const phase = SurfKingGame.phases[ctx.phase]
        expect(phase.moves[command.move](G, ctx, ...command.args)).not.toBe(INVALID_MOVE)
        ctx.numMoves++
        if (ctx.phase === 'phaseA') {
            if (phase.endIf(G)) {
                phase.onEnd(G, ctx)
                ctx.phase = 'phaseB'
                SurfKingGame.phases.phaseB.onBegin(G, ctx)
                ctx.currentPlayer = '0'
            } else ctx.currentPlayer = String((Number(ctx.currentPlayer) + 1) % n)
            ctx.numMoves = 0
        } else if (end) {
            end = false
            ctx.currentPlayer = String((Number(ctx.currentPlayer) + 1) % n)
            ctx.numMoves = 0
        }
    }
    return { G, ctx, advance }
}

test.each([2, 3, 4, 5, 6, 7])('Classic bots finish a seeded %i-player match through original moves', n => {
    const { G, ctx, advance } = fixture(n, 15 * 8971 + n * 31)
    for (let i = 0; i < 900 && !SurfKingGame.endIf(G); i++) {
        const view = classicDecisionView(G, ctx)
        expect(view.G.deck).toBeUndefined()
        expect(view.ctx.random).toBeUndefined()
        for (const [id, p] of Object.entries(view.G.players)) if (id !== ctx.currentPlayer) expect(p.cards).toEqual([])
        for (const cell of view.G.cells) if (cell.player) expect(cell.player.cards).toBeUndefined()
        const level = ['easy', 'medium', 'hard'][Number(ctx.currentPlayer) % 3]
        const action = chooseClassicBotAction(view.G, view.ctx, level)
        expect(action).not.toBeNull()
        expect(chooseClassicBotAction(view.G, view.ctx, level)).toEqual(action)
        advance(action)
    }
    expect(SurfKingGame.endIf(G)).toBeDefined()
})

test('Classic Jumping discards its own card even when removing an earlier owned Stone', () => {
    const { G, ctx } = fixture(2, 42)
    ctx.currentPlayer = '1'
    const p = G.players[1]
    const stone = { ...CardStone, CellPosition: 14, OwnerPosition: 1 }
    p.cards = [stone, { ...CardJumping }]
    p.activeCard = [{ ...stone, RemaningTurn: 2 }]
    G.cells[14].obstacle = stone
    expect(executeCardAction(G, ctx, 1, [14])).toBe(true)
    expect(p.cards).toEqual([])
    expect(p.activeCard).toEqual([])
    expect(G.discardedCards).toContainEqual(CardJumping)
})

test('Classic boundary effects do not index outside the board or recurse forever', () => {
    const { G, ctx } = fixture(2, 42)
    ctx.random.Number = () => .6 // backward from the first row
    G.cells[2].obstacle = CardCyclone
    expect(checkAndProcessAnyObstacle(G, ctx, 2, 0)).toEqual({ newTo: 2, newEnergyToLose: 0 })
    expect(moveToNextHexUnoccupiedByTsunami(G, ctx, 0, 0, -7)).toBe(false)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ ...CardTsunami }]
    ctx.phase = 'phaseB'
    expect(classicCardOptions(G, ctx, 0).cellIds).not.toContain(49)
    expect(executeCardAction(G, ctx, 0, [49])).toBe(true)
})


describe.each(['easy', 'medium', 'hard'])('Classic %s card conservation', level => {
    function islandFixture(target) {
        const { G, ctx } = fixture(2, 81)
        ctx.phase = 'phaseB'
        ctx.currentPlayer = '0'
        ctx.numMoves = 0
        G.turn = 3
        G.currentMove = 'use_card'
        for (const cell of G.cells) {
            cell.player = undefined
            cell.obstacle = { ...CardStone }
        }
        Object.assign(G.players[0], { cellPosition: 16, energy: 2, activeCard: [], cards: [{ ...CardIsland }],
            blocked: false, moved: false, played: false, fellOffTheBoard: -1 })
        Object.assign(G.players[1], { cellPosition: 1, energy: 2, activeCard: [], cards: [],
            blocked: false, moved: false, played: false, fellOffTheBoard: -1 })
        for (const player of Object.values(G.players)) {
            G.cells[player.cellPosition].player = player
            G.cells[player.cellPosition].obstacle = undefined
        }
        G.cells[target].obstacle = undefined
        return { G, ctx }
    }

    test('keeps an island when the only available placement is behind', () => {
        const { G, ctx } = islandFixture(9)
        expect(classicCardOptions(G, ctx, 0).cellIds).toEqual([9])
        const view = classicDecisionView(G, ctx)
        expect(chooseClassicBotAction(view.G, view.ctx, level)).toEqual({ move: 'pass', args: [] })
    })

    test('can place a forward island and enters it after the remaining phases', () => {
        let placements = 0
        for (let round = 2; round <= 30; round++) {
            const { G, ctx } = islandFixture(23)
            G.turn = round
            const choose = () => {
                const view = classicDecisionView(G, ctx)
                const before = JSON.stringify(view)
                const action = chooseClassicBotAction(view.G, view.ctx, level)
                expect(JSON.stringify(view)).toBe(before)
                return action
            }
            const moves = SurfKingGame.phases.phaseB.moves
            const action = choose()
            if (action.move !== 'useCard') continue
            expect(action.args).toEqual([0, [23]])
            expect(moves.useCard(G, ctx, ...action.args)).not.toBe(INVALID_MOVE)
            ctx.numMoves++
            while (G.currentMove !== 'maneuver') {
                expect(choose()).toEqual({ move: 'pass', args: [] })
                expect(moves.pass(G, ctx)).not.toBe(INVALID_MOVE)
                ctx.numMoves++
            }
            const next = choose()
            expect(next).toEqual({ move: 'maneuver', args: [16, 23] })
            expect(moves.maneuver(G, ctx, ...next.args)).not.toBe(INVALID_MOVE)
            expect(G.players[0].cellPosition).toBe(23)
            expect(G.players[0].energy).toBe(3)
            placements++
        }
        expect(placements).toBeGreaterThan(0)
    })

    test('keeps an energy card at the cap', () => {
        const { G, ctx } = islandFixture(23)
        G.players[0].energy = 4
        G.players[0].cards = [{ ...CardEnergyX2 }]
        const view = classicDecisionView(G, ctx)
        expect(chooseClassicBotAction(view.G, view.ctx, level)).toEqual({ move: 'pass', args: [] })
    })
})
