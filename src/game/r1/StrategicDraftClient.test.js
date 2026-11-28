import { Client } from 'boardgame.io/client'
import { SurfKingR1StrategicDraft } from './SurfKingR1'

test.each([2, 3, 4, 5, 6, 7])('boardgame.io draft transitions to round one for %i players', numPlayers => {
    const client = Client({ game: { ...SurfKingR1StrategicDraft, seed: 'draft-integration' }, numPlayers })
    client.start()
    try {
        const order = client.getState().G.order.slice()
        for (const id of order.slice().reverse().slice(0, -1)) {
            const state = client.getState()
            expect(Number(state.ctx.currentPlayer)).toBe(id)
            client.moves.chooseStart(state.G.draft.available[0])
        }
        const { G, ctx } = client.getState()
        expect(G.draft).toBeNull()
        expect(Number(ctx.currentPlayer)).toBe(order[0])
        expect(G.currentMove).toBe('use_card')
        expect(G.turn).toBe(1)
        expect(new Set(Object.values(G.players).map(p => p.cellPosition)).size).toBe(numPlayers)
    } finally { client.stop() }
})
