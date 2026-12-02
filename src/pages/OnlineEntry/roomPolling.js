export const ROOM_POLL_MS = 5000
export const ROOM_MAX_POLL_MS = 30000

// One sequential read at a time. null means the caller is busy with another
// request, not a transport failure. Never retry a mutation here.
export function startRoomPolling(poll, { schedule = setTimeout, cancel = clearTimeout } = {}) {
    let stopped = false
    let timer
    let delay = ROOM_POLL_MS
    async function tick() {
        if (stopped) return
        let result
        try { result = await poll() } catch { result = false }
        if (stopped) return
        if (result === true) delay = ROOM_POLL_MS
        else if (result === false) delay = Math.min(ROOM_MAX_POLL_MS, delay * 2)
        timer = schedule(tick, delay)
    }
    tick()
    return () => { stopped = true; cancel(timer) }
}
