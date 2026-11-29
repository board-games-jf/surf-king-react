import { useEffect } from 'react'

// The queue owner stores the absolute start; this hook only wakes it. Browser
// timers may be throttled or frozen, so also reconcile on return to the page.
export function useCueClock(cue, startedAt, duration, onAdvance) {
    useEffect(() => {
        if (!cue || !Number.isFinite(startedAt)) return
        const deadline = startedAt + (Number.isFinite(duration) && duration > 0 ? duration : 0)
        let timer, cancelled = false
        const wake = () => {
            if (cancelled) return
            clearTimeout(timer)
            const now = Date.now()
            if (now >= deadline) onAdvance(cue, startedAt, now)
            else timer = setTimeout(wake, deadline - now)
        }
        wake()
        document.addEventListener('visibilitychange', wake)
        window.addEventListener('focus', wake)
        window.addEventListener('pageshow', wake)
        return () => {
            cancelled = true
            clearTimeout(timer)
            document.removeEventListener('visibilitychange', wake)
            window.removeEventListener('focus', wake)
            window.removeEventListener('pageshow', wake)
        }
    }, [cue, startedAt, duration, onAdvance])
}
