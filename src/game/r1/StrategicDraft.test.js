import { INVALID_MOVE } from 'boardgame.io/core'
import { setupAdaptiveR1, setupStrategicDraftR1, chooseR1Start, beginR1Turn, r1QuickManeuver, useR1Card, passR1, r1DropIn, recoverR1, SurfKingR1StrategicDraft } from './SurfKingR1'
import { adaptiveStartingResources } from './matchSetup'

function fixture(n, number = 0) {
    return { numPlayers: n, currentPlayer: '0', random: {
        Number: () => number, Shuffle: values => values.slice(), D6: () => 6,
    }, events: { endTurn: jest.fn() } }
}

test.each([2,3,4,5,6,7])('draft setup and complete reverse order for %i players', n => {
    for (const number of [0, .9]) {
        const ctx = fixture(n, number)
        const random = setupAdaptiveR1(fixture(n, number))
        const G = setupStrategicDraftR1(ctx)
        expect(G.order).toEqual(random.order)
        expect(G.draft.available).toEqual(Object.values(random.players).map(p => p.cellPosition).sort((a,b) => a-b))
        expect(G.activeCellIds).toEqual(random.activeCellIds)
        expect(G.cells).toEqual(random.cells)
        expect(G.nextPlayer).toBe(G.order[n-1])
        expect(SurfKingR1StrategicDraft.turn.order.first(G)).toBe(G.order[n-1])
        const available = G.draft.available.slice()
        const reverse = G.order.slice().reverse()
        for (let i = 0; i < n-1; i++) {
            const chooser = reverse[i], id = available[i]
            ctx.currentPlayer = String(chooser)
            beginR1Turn(G, ctx)
            expect(G.currentMove).toBe('draft')
            const before = JSON.stringify(G)
            expect(chooseR1Start(G, { ...ctx, currentPlayer: String(G.order[0]) }, id)).toBe(INVALID_MOVE)
            expect(chooseR1Start(G, ctx, 49)).toBe(INVALID_MOVE)
            if (i) expect(chooseR1Start(G, ctx, available[0])).toBe(INVALID_MOVE)
            expect(r1QuickManeuver(G, ctx, id)).toBe(INVALID_MOVE)
            expect(useR1Card(G, ctx, 0)).toBe(INVALID_MOVE)
            expect(passR1(G, ctx)).toBe(INVALID_MOVE)
            expect(r1DropIn(G, ctx, id, 1)).toBe(INVALID_MOVE)
            expect(recoverR1(G, ctx)).toBe(INVALID_MOVE)
            expect(JSON.stringify(G)).toBe(before)
            chooseR1Start(G, ctx, id)
            expect(G.players[chooser].cellPosition).toBe(id)
            expect(ctx.events.endTurn).toHaveBeenCalledTimes(i+1)
        }
        expect(G.draft).toBeNull()
        expect(G.nextPlayer).toBe(G.order[0])
        expect(G.currentMove).toBe('use_card')
        expect(G.turn).toBe(1)
        expect(G.completedInRound).toBe(0)
        expect(G.players[G.order[0]].cellPosition).toBe(available[n-1])
        expect(chooseR1Start(G, ctx, available[0])).toBe(INVALID_MOVE)
        const cards = [...G.deck, ...Object.values(G.players).flatMap(p => p.cards)]
        expect(G.dynamicDeckVersion).toBe(3)
        expect(cards).toHaveLength(52)
        expect(new Set(cards.map(c => c.id)).size).toBe(52)
        G.order.forEach((id, slot) => {
            const expected = adaptiveStartingResources(n, slot, 'draft')
            expect(G.players[id].energy).toBe(expected.energy)
            expect(G.players[id].cards).toHaveLength(expected.cards)
            expect(G.players[id].cards).toEqual(random.players[id].cards)
            expect(G.players[id].energy).toBe([3,7].includes(n) ? 2 : random.players[id].energy)
        })
    }
})
