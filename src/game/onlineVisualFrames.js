// Revisions may jump by more than one boardgame.io state ID per accepted
// command. Only the server-provided predecessor link proves continuity.
// null means resynchronize to the current snapshot, not guess missing effects.
export function selectOnlineVisualFrames(frames, fromRevision, toRevision) {
    if (!Number.isSafeInteger(fromRevision) || !Number.isSafeInteger(toRevision) ||
        fromRevision < 0 || toRevision < fromRevision || !Array.isArray(frames) || frames.length > 12) return null
    if (fromRevision === toRevision) return []
    const selected = frames.filter(frame => frame?.revision > fromRevision)
    let cursor = fromRevision
    for (const frame of selected) {
        if (frame.fromRevision !== cursor || !Number.isSafeInteger(frame.revision) ||
            frame.revision <= cursor || frame.revision > toRevision || frame.visual?.ruleset !== 'R1') return null
        cursor = frame.revision
    }
    return cursor === toRevision ? selected : null
}
