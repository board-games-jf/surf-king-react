import { advanceTerrainPlayback } from './terrainPresentation'

// A queue head keeps its start when more outcomes are appended. A replacement,
// reset or freshly accepted action starts at its actual arrival, not in the past.
export function stampCueQueue(previous, next, now) {
    const head = next.queue[0]
    const startedAt = !head ? null : previous?.queue[0] === head &&
        Number.isFinite(previous.cueStartedAt) ? previous.cueStartedAt : now
    return next.cueStartedAt === startedAt ? next : { ...next, cueStartedAt: startedAt }
}

// Drain only the queue that was scheduled. Carry each expired deadline into
// the next stage instead of giving that stage a new full duration after waking.
export function catchUpCueQueue(playback, expected, startedAt, now, durationFor) {
    if (!expected || playback.queue[0] !== expected || playback.cueStartedAt !== startedAt ||
        !Number.isFinite(startedAt) || !Number.isFinite(now)) return playback
    let current = playback
    while (current.queue.length) {
        const duration = durationFor(current.queue[0])
        const deadline = current.cueStartedAt + (Number.isFinite(duration) && duration > 0 ? duration : 0)
        if (now < deadline) break
        const next = advanceTerrainPlayback(current, current.queue[0].key)
        if (next === current) break
        current = { ...next, cueStartedAt: next.queue.length ? deadline : null }
    }
    return current
}

// A deliberate skip is not elapsed time: start the next stage now.
export function skipCueQueue(playback, expected, now) {
    if (!expected || playback.queue[0] !== expected) return playback
    return stampCueQueue(playback, advanceTerrainPlayback(playback, expected.key), now)
}
