import { useEffect, useState } from 'react'
import { victoryCueDuration } from './victoryPresentation'
import { advanceTerrainPlayback, createTerrainPlayback, updateTerrainPlayback } from './terrainPresentation'

// Owned by the local session, not by a mounted renderer. The render-phase
// adjustment prevents a new authoritative snapshot reaching the scene before
// its first visual stage. A timer advances only the currently active cue.
export function useTerrainPlayback(source, fast = false, resetKey = null) {
    const [stored, setStored] = useState(() => createTerrainPlayback(source, fast, resetKey))
    const playback = updateTerrainPlayback(stored, source, fast, resetKey)
    if (playback !== stored) setStored(playback)
    const cue = playback.queue[0]
    const reducedMotion = useReducedTerrainMotion()
    const [clock, setClock] = useState(null)
    useEffect(() => {
        setClock(cue ? { cue, startedAt: Date.now() } : null)
    }, [cue])
    const cueStartedAt = cue && clock?.cue === cue ? clock.startedAt : null
    const duration = victoryCueDuration(cue, reducedMotion)
    useEffect(() => {
        if (!cue || cueStartedAt == null) return
        const timer = setTimeout(() => setStored(current => current.queue[0] === cue
            ? advanceTerrainPlayback(current, cue.key) : current), Math.max(0, duration - (Date.now() - cueStartedAt)))
        return () => clearTimeout(timer)
    }, [cue, cueStartedAt, duration])
    const skipVictory = () => {
        if (cue?.kind === 'victory') setStored(current => current.queue[0] === cue
            ? advanceTerrainPlayback(current, cue.key) : current)
    }
    return { ...playback, cueStartedAt, skipVictory, reducedMotion }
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
