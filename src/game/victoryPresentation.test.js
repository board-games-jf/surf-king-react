import { collectVictoryCue, isVictoryPending, projectVictory, VICTORY_NOTICE_MS } from './victoryPresentation'

const resolve = G => G.winner ?? null
const before = { ruleset: 'R1', players: { 0: {}, 1: {} }, winner: null }

test('only a newly resolved authoritative winner produces a public cue', () => {
    const after = { ...before, winner: 0 }
    expect(collectVictoryCue(before, after, resolve)).toEqual({
        key: 'victory:0', kind: 'victory', playerId: 0, reason: 'beach', durationMs: VICTORY_NOTICE_MS })
    expect(collectVictoryCue(after, after, resolve)).toBe(null)
    expect(collectVictoryCue(null, after, resolve)).toBe(null)
    expect(collectVictoryCue(before, { ...after, winner: 9 }, resolve)).toBe(null)
    expect(collectVictoryCue(before, { ...after, winnerReason: 'dominion' }, resolve).reason).toBe('dominion')
})

test('delay only visual winner until active cue; keep snapshots immutable', () => {
    const snapshot = { winnerPlayerId: '0', winnerReason: 'dominion', players: [] }
    const cue = collectVictoryCue(before, { ...before, winner: 0, winnerReason: 'dominion' }, resolve)
    expect(isVictoryPending({ queue: [cue] }, 0)).toBe(true)
    expect(projectVictory(snapshot, { queue: [{ kind: 'fall' }, cue] }).winnerPlayerId).toBeUndefined()
    expect(projectVictory(snapshot, { queue: [cue] })).toBe(snapshot)
    expect(projectVictory(snapshot, { queue: [] })).toBe(snapshot)
    expect(snapshot.winnerPlayerId).toBe('0')
})
