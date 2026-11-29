import { useCallback, useState } from 'react'
import { useCueClock } from '../../game/useCueClock'
import { stampCueQueue, catchUpCueQueue } from '../../game/cueQueueClock'

const empty = () => ({ queue: [], stageKeys: [], stage: false, cueStartedAt: null })
const durationFor = cue => cue?.durationMs

// Independent preview state, same absolute queue deadlines as matches.
export function useStudioPlayback() {
    const [stored, setPlayback] = useState(empty)
    const playback = catchUpCueQueue(stored, stored.queue[0], stored.cueStartedAt, Date.now(), durationFor)
    if (playback !== stored) setPlayback(playback)
    const cue = playback.queue[0]
    const startedAt = playback.cueStartedAt
    const advance = useCallback((expected, start, now) => setPlayback(current =>
        catchUpCueQueue(current, expected, start, now, durationFor)), [])
    useCueClock(cue, startedAt, durationFor(cue), advance)
    const start = plan => setPlayback(stampCueQueue(null, {
        queue: plan.queue.map(item => ({ ...item })), stageKeys: plan.queue.map(item => item.key), stage: true
    }, Date.now()))
    const cancel = () => setPlayback(empty())
    return { cue, busy: !!cue, startedAt, start, cancel }
}
