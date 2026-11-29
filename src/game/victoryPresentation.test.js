import { VICTORY_DURATION } from '../map/views/Board3D/victoryMotion'
import { collectVictoryCue, isVictoryPending, projectVictory, VICTORY_NOTICE_MS, victoryCueDuration, victoryCueTime, localVictoryResult } from './victoryPresentation'

const resolve = G => G.winner ?? null
const before = { ruleset: 'R1', players: { 0: {}, 1: {} }, winner: null }

test('only a newly resolved authoritative winner produces a public cue', () => {
    const after = { ...before, winner: 0 }
    expect(collectVictoryCue(before, after, resolve)).toEqual({
        key: 'victory:0', kind: 'victory', playerId: 0, reason: 'beach', durationMs: VICTORY_DURATION })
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

test('beach uses the existing cinematic length; Dominion and reduced motion stay short', () => {
    const beach = collectVictoryCue(before, { ...before, winner: 0 }, resolve)
    const dominion = collectVictoryCue(before, { ...before, winner: 0, winnerReason: 'dominion' }, resolve)
    expect(victoryCueDuration(beach)).toBe(VICTORY_DURATION)
    expect(victoryCueDuration(beach, true)).toBe(VICTORY_NOTICE_MS)
    expect(victoryCueDuration(dominion)).toBe(VICTORY_NOTICE_MS)
    expect(victoryCueTime(1000, 3500)).toBe(2500)
    expect(victoryCueTime(1000, 500)).toBe(0)
    expect(victoryCueTime(1000, 20000)).toBe(VICTORY_DURATION)
    expect(victoryCueTime(null, 3500)).toBe(0)
    expect(victoryCueTime(1000, 1001, true)).toBe(VICTORY_DURATION)
})

test('local result waits for prior effects, holds after queue expiry and excludes history', () => {
    const after = { ...before, winner: 0 }
    const cue = collectVictoryCue(before, after, resolve)
    expect(localVictoryResult(before, { queue: [] }, resolve)).toBeNull()
    expect(localVictoryResult(after, { queue: [{ kind: 'fall' }, cue] }, resolve)).toBeNull()
    expect(localVictoryResult(after, { queue: [cue], cueStartedAt: 1000 }, resolve)).toEqual({ cue, settled: false, startedAt: 1000 })
    const result = localVictoryResult(after, { queue: [] }, resolve)
    expect(result).toMatchObject({ cue: { key: cue.key, playerId: 0, reason: 'beach' }, settled: true, startedAt: null })
    expect(localVictoryResult(after, { queue: [] }, resolve, true)).toBeNull()
    expect(localVictoryResult({ ...after, winnerReason: 'dominion' }, { queue: [] }, resolve).cue.reason).toBe('dominion')
})
