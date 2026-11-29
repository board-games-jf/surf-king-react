import { cueElapsedMs, rendererCueStart, timedCueReady } from './cueTime'

test('late renderers use the original phase rather than restarting, across monotonic origins', () => {
    const cue = { startedAt: 1000, durationMs: 3000 }
    for (const frameNow of [0, 50, 5000, 100000]) {
        expect(frameNow - rendererCueStart(cue.startedAt, 2250, frameNow)).toBe(1250)
    }
    expect(timedCueReady(cue, 2250)).toBe(true)
    expect(timedCueReady(cue, 3999)).toBe(true)
    expect(timedCueReady(cue, 4000)).toBe(false)
    expect(timedCueReady({ ...cue, startedAt: null }, 2250)).toBe(false)
    expect(timedCueReady(null, 2250)).toBe(false)
    expect(cueElapsedMs(1000, 800)).toBe(0)
})

test('no malformed or expired cue can start a visual clip', () => {
    for (const cue of [{ startedAt: NaN, durationMs: 100 }, { startedAt: 0, durationMs: 0 },
        { startedAt: 0, durationMs: Infinity }, { startedAt: 0, durationMs: 100 }]) {
        expect(timedCueReady(cue, 100)).toBe(false)
    }
})
