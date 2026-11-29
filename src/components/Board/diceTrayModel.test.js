import { pendingDiceTray, resolvedDiceTray, diceFaceTurn } from './diceTrayModel'

const players = [{ position: 0, energy: 4, cellPosition: 3 }, { position: 1, energy: 4, cellPosition: 4 }]
const ctx = { currentPlayer: '0' }
const cells = { 4: { player: { position: 1 } } }
test('R1 visual counts follow chosen dice and the defender cap without inventing results', () => {
    const G = { ruleset: 'R1', players, cells }
    expect(pendingDiceTray(G, ctx, [4, 1, 1])).toEqual({ attackerId: 0, defenderId: 1, attackerDice: [null], defenderDice: [null, null], rolling: true, classic: false })
    expect(pendingDiceTray(G, ctx, [4, 2, 1]).attackerDice).toHaveLength(2)
    expect(pendingDiceTray(G, ctx, [4, 3, 1])).toBeNull()
})
test('Classic shows every die and preserves zero as a real result', () => {
    const G = { players, cells }
    expect(pendingDiceTray(G, ctx, [4]).attackerDice).toHaveLength(4)
    const cue = { kind: 'combat', attackerId: 0, defenderId: 1, attackerDice: [5, 0], defenderDice: [0] }
    expect(resolvedDiceTray(cue, true)).toEqual({ attackerId: 0, defenderId: 1, attackerDice: [5, 0], defenderDice: [0], rolling: false, classic: true })
    expect(diceFaceTurn(0, true)).toBe(diceFaceTurn(1, false))
    expect(resolvedDiceTray({ kind: 'fall' }, true)).toBeNull()
})
test('six values map to six distinct face orientations per edition', () => {
    for (const classic of [true, false]) {
        const values = Array.from({length: 6}, (_, i) => i + (classic ? 0 : 1))
        expect(new Set(values.map(v => diceFaceTurn(v, classic))).size).toBe(6)
    }
})
