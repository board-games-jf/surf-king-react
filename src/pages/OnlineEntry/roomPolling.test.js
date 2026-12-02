import { startRoomPolling } from './roomPolling'

test('polling backs off to a cap, skips occupied requests, and recovers the normal interval', async () => {
    const results = [true, false, false, false, false, null, true]
    const scheduled = []
    const poll = jest.fn(async () => results.shift())
    const cancel = jest.fn()
    const stop = startRoomPolling(poll, {
        schedule: (callback, delay) => { scheduled.push({ callback, delay }); return scheduled.length },
        cancel,
    })
    await Promise.resolve()
    for (const delay of [5000, 10000, 20000, 30000, 30000, 30000, 5000]) {
        expect(scheduled[0].delay).toBe(delay)
        if (scheduled.length === 1 && poll.mock.calls.length === 7) break
        const { callback } = scheduled.shift()
        await callback()
    }
    expect(poll).toHaveBeenCalledTimes(7)
    stop()
    await scheduled[0].callback()
    expect(poll).toHaveBeenCalledTimes(7)
    expect(cancel).toHaveBeenCalledTimes(1)
})

test('unmount while a read is pending never schedules another read', async () => {
    let settle
    const schedule = jest.fn()
    const stop = startRoomPolling(() => new Promise(resolve => { settle = resolve }), { schedule, cancel: jest.fn() })
    stop()
    settle(true)
    await Promise.resolve()
    expect(schedule).not.toHaveBeenCalled()
})
