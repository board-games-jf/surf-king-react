// Bound the entire request (identity verification, transport and response body).
// A timeout is an uncertain outcome, not proof that a server write failed.
export const ROOM_TIMEOUT_MS = 30000

export async function withRoomDeadline(run, timeoutMs = ROOM_TIMEOUT_MS) {
    const controller = new AbortController()
    let timer
    try {
        const deadline = new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(new Error('TEMPORARY_UNAVAILABLE'))
                controller.abort()
            }, timeoutMs)
        })
        return await Promise.race([deadline, Promise.resolve().then(() => run(controller.signal))])
    } finally {
        clearTimeout(timer)
    }
}
