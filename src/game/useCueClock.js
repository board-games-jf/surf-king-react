import { useEffect, useState } from 'react'

// Shared queue timing. The owner supplies the cue and the guarded advance;
// renderer updates never reset the start timestamp.
export function useCueClock(cue, duration, onAdvance) {
    const [clock, setClock] = useState(null)
    useEffect(() => {
        setClock(cue ? { cue, startedAt: Date.now() } : null)
    }, [cue])
    const startedAt = cue && clock?.cue === cue ? clock.startedAt : null
    useEffect(() => {
        if (!cue || startedAt == null) return
        const timer = setTimeout(() => onAdvance(cue), Math.max(0, duration - (Date.now() - startedAt)))
        return () => clearTimeout(timer)
    }, [cue, startedAt, duration, onAdvance])
    return startedAt
}
