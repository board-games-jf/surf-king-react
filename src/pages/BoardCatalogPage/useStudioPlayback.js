import { useCallback, useState } from 'react'
import { useCueClock } from '../../game/useCueClock'
import { advanceTerrainPlayback } from '../../game/terrainPresentation'

const empty = () => ({ queue: [], stageKeys: [], stage: false })

// A separate preview queue, using the same guarded advancement and clock as
// matches. The catalog is never a game state and no history is written.
export function useStudioPlayback() {
    const [playback, setPlayback] = useState(empty)
    const cue = playback.queue[0]
    const advance = useCallback(expected => setPlayback(current => current.queue[0] === expected
        ? advanceTerrainPlayback(current, expected.key) : current), [])
    const startedAt = useCueClock(cue, cue?.durationMs, advance)
    const start = plan => setPlayback({ queue: plan.queue, stageKeys: plan.queue.map(item => item.key), stage: true })
    const cancel = () => setPlayback(empty())
    return { cue, busy: !!cue, startedAt, start, cancel }
}
