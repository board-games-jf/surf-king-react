import { stampCueQueue, catchUpCueQueue, skipCueQueue } from './cueQueueClock'

const durationFor = cue => cue.durationMs
const start = (queue, now = 1000) => stampCueQueue(null,
    { queue, stageKeys: queue.map(c => c.key), stage: !!queue.length }, now)
const cues = () => [{ key: 'route', durationMs: 1750 }, { key: 'energy', durationMs: 1800 },
    { key: 'fall', durationMs: 1080 }, { key: 'victory', kind: 'victory', durationMs: 8400 }]
const wake = (state, now, duration = durationFor) => catchUpCueQueue(state, state.queue[0], state.cueStartedAt, now, duration)

test('late wake drains expired stages and preserves the exact start of the next stage', () => {
    const initial = start(cues())
    expect(wake(initial, 2749)).toBe(initial)
    const next = wake(initial, 4900)
    expect(next.queue.map(c => c.key)).toEqual(['fall', 'victory'])
    expect(next.stageKeys).toEqual(['fall', 'victory'])
    expect(next.cueStartedAt).toBe(4550)
    expect(wake(next, 5630).cueStartedAt).toBe(5630)
    const done = wake(next, 15000)
    expect(done.queue).toEqual([])
    expect(done.stageKeys).toEqual([])
    expect(done.stage).toBe(false)
    expect(done.cueStartedAt).toBe(null)
    expect(wake(done, 90000)).toBe(done)
    expect(initial.queue.length).toBe(4)
})

test('append keeps the old deadline but a new action after an empty queue starts now', () => {
    const initial = start(cues())
    const added = { key: 'new-card', durationMs: 3000 }
    const partial = wake(initial, 3000)
    const appended = stampCueQueue(partial, { ...partial, queue: [...partial.queue, added],
        stageKeys: [added.key] }, 3000)
    expect(appended.cueStartedAt).toBe(2750)
    const beforeNew = wake(appended, 14030)
    expect(beforeNew.queue).toEqual([added])
    expect(beforeNew.cueStartedAt).toBe(14030)
    expect(beforeNew.stageKeys).toEqual(['new-card'])
    const done = wake(initial, 20000)
    const fresh = stampCueQueue(done, { ...done, queue: [added], stageKeys: [added.key], stage: true }, 20000)
    expect(fresh.cueStartedAt).toBe(20000)
    expect(wake(fresh, 20000)).toBe(fresh)
})

test('stale wake cannot advance replacement, reset, or same cue with a different start', () => {
    const initial = start(cues())
    const expected = initial.queue[0]
    const replacement = start(cues(), 2000)
    const reset = start([], 2000)
    expect(catchUpCueQueue(replacement, expected, 1000, 30000, durationFor)).toBe(replacement)
    expect(catchUpCueQueue(reset, expected, 1000, 30000, durationFor)).toBe(reset)
    const restarted = start([expected], 2000)
    expect(catchUpCueQueue(restarted, expected, 1000, 30000, durationFor)).toBe(restarted)
    expect(skipCueQueue(replacement, expected, 3000)).toBe(replacement)
})

test('explicit skip starts the next stage at the skip instant; reduced victory uses effective duration', () => {
    const initial = start(cues())
    const skipped = skipCueQueue(initial, initial.queue[0], 1250)
    expect(skipped.queue[0].key).toBe('energy')
    expect(skipped.cueStartedAt).toBe(1250)
    const reduced = cue => cue.kind === 'victory' ? 2000 : cue.durationMs
    const next = wake(initial, 6500, reduced)
    expect(next.queue[0].key).toBe('victory')
    expect(next.cueStartedAt).toBe(5630)
    expect(wake(next, 7630, reduced).queue).toEqual([])
})

test('bad durations cannot block the queue; backward wall-clock jumps do not advance early', () => {
    const initial = start([{ key: 'zero', durationMs: 0 }, { key: 'bad', durationMs: NaN },
        { key: 'negative', durationMs: -1 }, { key: 'next', durationMs: 100 }])
    expect(wake(initial, 900)).toBe(initial)
    const next = wake(initial, 1000)
    expect(next.queue[0].key).toBe('next')
    expect(next.cueStartedAt).toBe(1000)
    expect(wake(next, 1099)).toBe(next)
    expect(wake(next, 1100).queue).toEqual([])
})

test('catch-up matches a perfectly scheduled queue across many deterministic wake patterns', () => {
    for (let seed = 1; seed <= 100; seed++) {
        const queue = Array.from({ length: 2 + seed % 11 }, (_, i) => ({
            key: 'stage:' + i, durationMs: 150 + (seed * 137 + i * 293) % 8400
        }))
        const initial = start(queue)
        for (const now of [1000, 1001, 1950, 4000, 8400, 10000, 25000, 90000]) {
            let i = 0, expected = 1000
            while (i < queue.length && expected + queue[i].durationMs <= now) expected += queue[i++].durationMs
            const actual = wake(initial, now)
            expect(actual.queue).toEqual(queue.slice(i))
            expect(actual.stageKeys).toEqual(queue.slice(i).map(c => c.key))
            expect(actual.cueStartedAt).toBe(i === queue.length ? null : expected)
            expect(actual.stage).toBe(i < queue.length)
        }
    }
})
