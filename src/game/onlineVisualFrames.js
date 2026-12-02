import { actionPresentationPlan, createTerrainPlayback } from './terrainPresentation'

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

// The authoritative source remains the newest state. The visual-only queue
// holds at most twelve pending action groups, each with its own public endpoint.
// Never use a presentation frame as a command/legality snapshot.
export function createOnlineTerrainPlayback(source, revision, resetKey) {
    return { ...createTerrainPlayback(source, false, resetKey), onlineRevision: revision }
}

export function updateOnlineTerrainPlayback(playback, source, revision, frames, resetKey) {
    const reset = () => createOnlineTerrainPlayback(source, revision, resetKey)
    if (playback.resetKey !== resetKey || !playback.source || !source ||
        !Number.isSafeInteger(playback.onlineRevision) || playback.source.ruleset !== source.ruleset) return reset()
    if (revision === playback.onlineRevision) return playback
    const selected = selectOnlineVisualFrames(frames, playback.onlineRevision, revision)
    if (!selected) return reset()
    let previous = playback.source
    const queue = [...playback.queue]
    for (const frame of selected) {
        const plan = actionPresentationPlan(previous, frame.visual, frame.revision)
        queue.push(...plan.map(cue => ({ ...cue, key: 'online:' + frame.revision + ':' + cue.key,
            frameRevision: frame.revision, visualFrame: frame.visual })))
        previous = frame.visual
    }
    // A long-disconnected or heavily backlogged viewer recovers the latest
    // authoritative board, not a fictional transition or an unbounded replay.
    if (queue.length > 128 || new Set(queue.map(cue => cue.frameRevision)).size > 12) return reset()
    return { ...playback, source, onlineRevision: revision, queue, sequence: revision,
        stage: queue.length > 0, stageKeys: queue.map(cue => cue.key), parallelEffect: null }
}
