import React from 'react'
import { act, render, screen } from '@testing-library/react'
import { useTerrainPlayback } from './useTerrainPlayback'

const before = { turn: 1, players: { 0: { cellPosition: 8 } } }
const after = { ...before, players: { 0: { cellPosition: 22 } }, classicTerrainSequence: 2,
    classicTerrainEvents: [
        { id: 1, playerId: 0, source: 'Cyclone', via: 15, to: 22 },
        { id: 2, playerId: 0, source: 'Shark', to: 22, amount: 2, direction: 'loss' }
    ] }
function Harness({ state, mode = '2d', timeline = 'live', fast = false }) {
    const playback = useTerrainPlayback(state, fast, timeline)
    return <output data-mode={mode}>{playback.queue[0]?.kind || 'idle'}</output>
}

test('one session timer survives renderer changes and cancels on history reset', () => {
    jest.useFakeTimers()
    try {
        const { rerender } = render(<Harness state={before}/>)
        rerender(<Harness state={after}/>)
        expect(screen.getByText('route')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(1000))
        rerender(<Harness state={after} mode="3d"/>)
        act(() => jest.advanceTimersByTime(750))
        expect(screen.getByText('energy')).toBeInTheDocument()
        rerender(<Harness state={before} mode="3d" timeline="history"/>)
        expect(screen.getByText('idle')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(3000))
        expect(screen.getByText('idle')).toBeInTheDocument()
        rerender(<Harness state={after} mode="3d" timeline="live"/>)
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})
