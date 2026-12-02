import { useCallback, useEffect, useState } from 'react'
import { victoryCueDuration } from './victoryPresentation'
import { useCueClock } from './useCueClock'
import { createTerrainPlayback, updateTerrainPlayback } from './terrainPresentation'
import { createOnlineTerrainPlayback, updateOnlineTerrainPlayback } from './onlineVisualFrames'
import { stampCueQueue, catchUpCueQueue, skipCueQueue } from './cueQueueClock'

// Owned by the local session, not by a mounted renderer. The render-phase
// adjustment prevents a new authoritative snapshot reaching the scene before
// its first visual stage. A timer advances only the currently active cue.
export function useTerrainPlayback(source, fast = false, resetKey = null, ordered = null) {
    const reducedMotion = useReducedTerrainMotion()
    const durationFor = useCallback(cue => victoryCueDuration(cue, reducedMotion), [reducedMotion])
    const [stored, setStored] = useState(() => stampCueQueue(null, ordered
        ? createOnlineTerrainPlayback(source, ordered.revision, resetKey)
        : createTerrainPlayback(source, fast, resetKey), Date.now()))
    // Settle elapsed stages before accepting a new snapshot, so newly
    // appended outcomes never inherit time from before their arrival.
    const now = Date.now()
    const caughtUp = catchUpCueQueue(stored, stored.queue[0], stored.cueStartedAt, now, durationFor)
    const effect = caughtUp.parallelEffect
    const settled = effect && now >= effect.startedAt + effect.durationMs
        ? { ...caughtUp, parallelEffect: null } : caughtUp
    const playback = stampCueQueue(settled, ordered
        ? updateOnlineTerrainPlayback(settled, source, ordered.revision, ordered.frames, resetKey)
        : updateTerrainPlayback(settled, source, fast, resetKey), now)
    if (playback !== stored) setStored(playback)
    const cue = playback.queue[0]
    const cueStartedAt = playback.cueStartedAt
    const advance = useCallback((expected, startedAt, wakeAt) =>
        setStored(current => catchUpCueQueue(current, expected, startedAt, wakeAt, durationFor)), [durationFor])
    useCueClock(cue, cueStartedAt, durationFor(cue), advance)
    const parallel = playback.parallelEffect
    const expireParallel = useCallback((expected) => setStored(current =>
        current.parallelEffect === expected ? { ...current, parallelEffect: null } : current), [])
    useCueClock(parallel, parallel?.startedAt, parallel?.durationMs, expireParallel)
    const skipVictory = () => {
        if (cue?.kind === 'victory') setStored(current => skipCueQueue(current, cue, Date.now()))
    }
    return { ...playback, skipVictory, reducedMotion }
}

export function useReducedTerrainMotion() {
    const [reduced, setReduced] = useState(() =>
        typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return
        const query = window.matchMedia('(prefers-reduced-motion: reduce)')
        const change = () => setReduced(query.matches)
        change()
        if (query.addEventListener) query.addEventListener('change', change)
        else query.addListener?.(change)
        return () => {
            if (query.removeEventListener) query.removeEventListener('change', change)
            else query.removeListener?.(change)
        }
    }, [])
    return reduced
}
