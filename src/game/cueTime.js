// Convert a session wall-clock timestamp to the renderer's monotonic clock.
// Missing timestamps are not fresh events: wait for the session to start them.
export function cueElapsedMs(startedAt, now) {
    return Number.isFinite(startedAt) && Number.isFinite(now) ? Math.max(0, now - startedAt) : 0
}

export function rendererCueStart(startedAt, wallNow, frameNow) {
    return frameNow - cueElapsedMs(startedAt, wallNow)
}

export function timedCueReady(cue, now) {
    return !!cue && Number.isFinite(cue.startedAt) && Number.isFinite(cue.durationMs) &&
        cue.durationMs > 0 && cueElapsedMs(cue.startedAt, now) < cue.durationMs
}
