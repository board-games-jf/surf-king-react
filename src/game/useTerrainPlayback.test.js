import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useTerrainPlayback } from './useTerrainPlayback'
import { TERRAIN_MOVE_MS } from './terrainPresentation'

const before = { turn: 1, players: { 0: { cellPosition: 8 } } }
const after = { ...before, players: { 0: { cellPosition: 22 } }, classicTerrainSequence: 2,
    classicTerrainEvents: [
        { id: 1, playerId: 0, source: 'Cyclone', via: 15, to: 22 },
        { id: 2, playerId: 0, source: 'Shark', to: 22, amount: 2, direction: 'loss' }
    ] }
function Harness({ state, mode = '2d', timeline = 'live', fast = false }) {
    const playback = useTerrainPlayback(state, fast, timeline)
    return <><output data-mode={mode} data-start={playback.cueStartedAt} data-effect={playback.parallelEffect?.name}>{playback.queue[0]?.kind || 'idle'}</output>
        <button type="button" onClick={playback.skipVictory}>Skip victory</button></>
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

test('a newer route replaces an unrelated card timer across view changes', () => {
    jest.useFakeTimers()
    try {
        const start = { ...before, ruleset: 'R1' }
        const card = { ...start, cardVisualEvent: { id: 1, name: 'Amulet', playerId: 0, origin: 8 } }
        const redirected = { ...card, players: { 0: { cellPosition: 22 } },
            cycloneTravelEvent: { id: 1, playerId: 0, from: 8, via: 15, to: 22 } }
        const { rerender } = render(<Harness state={start}/>)
        rerender(<Harness state={card}/>)
        expect(screen.getByText('card')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(1000))
        rerender(<Harness state={redirected} mode="3d"/>)
        expect(screen.getByText('route')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(1000))
        expect(screen.getByText('route')).toBeInTheDocument()
        rerender(<Harness state={redirected} mode="3d" fast/>)
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('victory waits for final travel, survives view switching and never replays a loaded result', () => {
    jest.useFakeTimers()
    try {
        const start = { ruleset: 'R1', turn: 2, players: { 0: { position: 0, cellPosition: 43 } }, winner: null }
        const finish = { ...start, players: { 0: { position: 0, cellPosition: 50 } }, winner: 0 }
        const { rerender } = render(<Harness state={start}/>)
        rerender(<Harness state={finish}/>)
        expect(screen.getByText('wait')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(500))
        rerender(<Harness state={finish} mode="3d"/>)
        act(() => jest.advanceTimersByTime(TERRAIN_MOVE_MS - 500))
        expect(screen.getByText('victory')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(8400))
        expect(screen.getByText('idle')).toBeInTheDocument()
        rerender(<Harness state={finish} timeline="history"/>)
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('skip completes only the active victory; switching views does not reset its start', () => {
    jest.useFakeTimers()
    try {
        const start = { ruleset: 'R1', turn: 2, players: { 0: { position: 0, cellPosition: 43 } }, winner: null }
        const finish = { ...start, players: { 0: { position: 0, cellPosition: 50 } }, winner: 0 }
        const { rerender } = render(<Harness state={start}/>)
        rerender(<Harness state={finish}/>)
        fireEvent.click(screen.getByRole('button', { name: 'Skip victory' }))
        expect(screen.getByText('wait')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(TERRAIN_MOVE_MS))
        const timestamp = screen.getByText('victory').getAttribute('data-start')
        act(() => jest.advanceTimersByTime(2000))
        rerender(<Harness state={finish} mode="3d"/>)
        expect(screen.getByText('victory')).toHaveAttribute('data-start', timestamp)
        fireEvent.click(screen.getByRole('button', { name: 'Skip victory' }))
        expect(screen.getByText('idle')).toBeInTheDocument()
        act(() => jest.advanceTimersByTime(8400))
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('ordinary move keeps one timestamp when switching renderer, then drains its queue', () => {
    jest.useFakeTimers()
    try {
        const start = { ruleset: 'R1', turn: 2, players: { 0: { cellPosition: 8 } } }
        const finish = { ...start, players: { 0: { cellPosition: 22 } } }
        const { rerender } = render(<Harness state={start}/>)
        rerender(<Harness state={finish}/>)
        const timestamp = screen.getByText('wait').getAttribute('data-start')
        act(() => jest.advanceTimersByTime(400))
        rerender(<Harness state={finish} mode="3d"/>)
        expect(screen.getByText('wait')).toHaveAttribute('data-start', timestamp)
        act(() => jest.advanceTimersByTime(TERRAIN_MOVE_MS - 400))
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('returning to a suspended page catches up multiple stages without waiting again', () => {
    jest.useFakeTimers()
    try {
        const { rerender } = render(<Harness state={before}/>)
        rerender(<Harness state={after}/>)
        const initial = Number(screen.getByText('route').getAttribute('data-start'))
        // Moving the wall clock does not execute the pending timer.
        act(() => { jest.setSystemTime(initial + 2000); document.dispatchEvent(new Event('visibilitychange')) })
        expect(screen.getByText('energy')).toHaveAttribute('data-start', String(initial + 1750))
        act(() => { jest.setSystemTime(initial + 10000); window.dispatchEvent(new Event('pageshow')) })
        expect(screen.getByText('idle')).toBeInTheDocument()
        rerender(<Harness state={before} timeline="history"/>)
        act(() => { jest.setSystemTime(initial + 20000); window.dispatchEvent(new Event('focus')) })
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('a newly accepted move after a suspended queue is not retroactively consumed', () => {
    jest.useFakeTimers()
    try {
        const { rerender } = render(<Harness state={before}/>)
        rerender(<Harness state={after}/>)
        const initial = Number(screen.getByText('route').getAttribute('data-start'))
        const next = { ...after, players: { 0: { cellPosition: 29 } } }
        jest.setSystemTime(initial + 10000)
        rerender(<Harness state={next}/>)
        expect(screen.getByText('wait')).toHaveAttribute('data-start', String(initial + 10000))
        act(() => jest.advanceTimersByTime(TERRAIN_MOVE_MS))
        expect(screen.getByText('idle')).toBeInTheDocument()
    } finally { jest.useRealTimers() }
})

test('Surf Current travels immediately; its parallel clip expires without delaying playback', () => {
    jest.useFakeTimers()
    try {
        const start = { ...before, ruleset: 'R1' }
        const card = { ...start, cardVisualEvent: { id: 1, name: 'Surf Current', playerId: 0 } }
        const step = { ...card, players: { 0: { cellPosition: 15 } } }
        const { rerender } = render(<Harness state={start}/>)
        rerender(<Harness state={card}/>)
        act(() => jest.advanceTimersByTime(100))
        rerender(<Harness state={step}/>)
        expect(screen.getByText('wait')).toHaveAttribute('data-effect', 'Surf Current')
        act(() => jest.advanceTimersByTime(TERRAIN_MOVE_MS))
        expect(screen.getByText('idle')).toHaveAttribute('data-effect', 'Surf Current')
        act(() => jest.advanceTimersByTime(2500 - 100 - TERRAIN_MOVE_MS))
        expect(screen.getByText('idle')).not.toHaveAttribute('data-effect')
    } finally { jest.useRealTimers() }
})
