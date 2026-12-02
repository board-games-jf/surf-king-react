import { withRoomDeadline } from './roomDeadline'

test('timeout rejects uncertain outcome and aborts a hanging transport', async () => {
    jest.useFakeTimers()
    try {
        let signal
        const result = withRoomDeadline(value => { signal = value; return new Promise(() => {}) }, 10)
        const assertion = expect(result).rejects.toThrow('TEMPORARY_UNAVAILABLE')
        await Promise.resolve()
        expect(signal.aborted).toBe(false)
        jest.advanceTimersByTime(10)
        await assertion
        expect(signal.aborted).toBe(true)
    } finally { jest.useRealTimers() }
})

test('successful and failed requests clear their deadline', async () => {
    jest.useFakeTimers()
    try {
        await expect(withRoomDeadline(async () => ({ room: null }))).resolves.toEqual({ room: null })
        await expect(withRoomDeadline(async () => { throw new Error('FORBIDDEN') })).rejects.toThrow('FORBIDDEN')
        expect(jest.getTimerCount()).toBe(0)
    } finally { jest.useRealTimers() }
})
