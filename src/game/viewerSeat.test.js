import { resolveLocalViewerSeat } from './viewerSeat'

test('a solo human remains the viewer in every seat and every bot turn', () => {
    for (let count = 2; count <= 7; count++) {
        const order = Array.from({length: count}, (_, i) => count - i - 1)
        const G = { players: Object.fromEntries(order.map(id => [id, {}])), order }
        for (const human of order) for (const turn of order) {
            const controllers = Array.from({length: count}, (_, i) => i === human ? 'human' : 'hard')
            expect(resolveLocalViewerSeat(G, { currentPlayer: String(turn) }, controllers)).toBe(human)
        }
    }
})

test('hot-seat follows human turns and retains the preceding human during bot turns', () => {
    const G = { players: {0:{},1:{},2:{},3:{}}, order: [2,1,0,3] }
    for (const [turn, viewer] of [[0,0],[1,2],[2,2],[3,0]]) {
        expect(resolveLocalViewerSeat(G, { currentPlayer: String(turn) }, ['human','hard','human','easy'])).toBe(viewer)
    }
    expect(resolveLocalViewerSeat(G, { currentPlayer: '3' }, ['easy','hard','hard','easy'])).toBeNull()
    expect(resolveLocalViewerSeat(G, { currentPlayer: '3' })).toBe(3)
})
