import { act, renderHook } from '@testing-library/react'
import { useCueClock } from './useCueClock'

test('visibility, focus and pageshow wake the scheduled cue with the original deadline', () => {
    jest.useFakeTimers()
    try {
        const cue = { key: 'route' }, start = Date.now(), advance = jest.fn()
        const { unmount } = renderHook(() => useCueClock(cue, start, 1750, advance))
        act(() => { jest.setSystemTime(start + 1000); window.dispatchEvent(new Event('focus')) })
        expect(advance).not.toHaveBeenCalled()
        act(() => { jest.setSystemTime(start + 2000); document.dispatchEvent(new Event('visibilitychange')) })
        expect(advance).toHaveBeenCalledWith(cue, start, start + 2000)
        unmount()
        act(() => { window.dispatchEvent(new Event('pageshow')); jest.advanceTimersByTime(5000) })
        expect(advance).toHaveBeenCalledTimes(1)
    } finally { jest.useRealTimers() }
})

test('replacing a cue removes the old timer and listeners', () => {
    jest.useFakeTimers()
    try {
        const first = { key: 'first' }, second = { key: 'second' }, start = Date.now(), advance = jest.fn()
        const { rerender, unmount } = renderHook(({ cue, startedAt }) => useCueClock(cue, startedAt, 1000, advance),
            { initialProps: { cue: first, startedAt: start } })
        act(() => jest.advanceTimersByTime(400))
        rerender({ cue: second, startedAt: start + 400 })
        act(() => jest.advanceTimersByTime(600))
        expect(advance).not.toHaveBeenCalled()
        act(() => { jest.setSystemTime(start + 2000); window.dispatchEvent(new Event('pageshow')) })
        expect(advance).toHaveBeenCalledTimes(1)
        expect(advance).toHaveBeenCalledWith(second, start + 400, start + 2000)
        unmount()
    } finally { jest.useRealTimers() }
})
