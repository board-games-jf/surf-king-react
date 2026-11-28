import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useStudioPlayback } from './useStudioPlayback'

function Harness() {
    const playback = useStudioPlayback()
    return <>
        <output>{playback.cue?.key || 'idle'}</output>
        <button onClick={() => playback.start({ queue: [
            { key: 'first', durationMs: 1100 }, { key: 'second', durationMs: 1400 }
        ] })}>Play</button>
        <button onClick={playback.cancel}>Cancel</button>
    </>
}

test('preview shares the sequential clock and cancels stale stages', () => {
    jest.useFakeTimers()
    try {
        render(<Harness/>)
        fireEvent.click(screen.getByRole('button', { name: 'Play' }))
        expect(screen.getByText('first')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(1100))
        expect(screen.getByText('second')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(screen.getByText('idle')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Play' }))
        act(() => jest.advanceTimersByTime(1100))
        expect(screen.getByText('second')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(1400))
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})
