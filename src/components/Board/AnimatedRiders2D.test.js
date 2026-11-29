import React from 'react'
import { act, render } from '@testing-library/react'
import AnimatedRiders2D from './AnimatedRiders2D'

const players = [{ position: 0, cellPosition: 22 }]
const renderRiders = (id, offsets) => <g data-testid="marker" data-cell={id}
    transform={`translate(${offsets[0]?.x || 0} ${offsets[0]?.y || 0})`}/>

test('a mounted 2D layer samples the current absolute travel, then settles without blocking cell input', () => {
    jest.useFakeTimers()
    try {
        const motion = { playerId: 0, kind: 'glide', from: 8, to: 22,
            startedAt: Date.now() - 300, durationMs: 950 }
        const props = { players, motions: [motion], renderRiders, activeCellIds: [8, 22] }
        const { getByTestId, container, rerender, unmount } = render(<svg><AnimatedRiders2D {...props}/></svg>)
        const marker = () => getByTestId('marker').getAttribute('transform')
        const initial = marker()
        expect(initial).not.toBe('translate(0 0)')
        expect(container.querySelector('[data-rider-layer]')).toHaveAttribute('pointer-events', 'none')
        act(() => jest.advanceTimersByTime(300))
        expect(marker()).not.toBe(initial)
        expect(marker()).not.toBe('translate(0 0)')
        act(() => jest.advanceTimersByTime(400))
        expect(marker()).toBe('translate(0 0)')
        rerender(<svg><AnimatedRiders2D {...props} motions={[]} activeCellIds={[8]}/></svg>)
        expect(container.querySelector('[data-testid="marker"]')).toBeNull()
        unmount()
    } finally { jest.useRealTimers() }
})

test('fall and recovery markers sample the existing session phase without restarting', () => {
    jest.useFakeTimers()
    try {
        const renderPose = (id, offsets) => <g data-testid="pose" data-fall={offsets[0]?.fall}/>
        const props = { players, motions: [], renderRiders: renderPose }
        const startedAt = Date.now() - 540
        const { getByTestId, rerender, unmount } = render(<svg><AnimatedRiders2D {...props}
            lifecycleMotions={[{ playerId: 0, kind: 'fall', startedAt, durationMs: 1080 }]}/></svg>)
        const value = () => Number(getByTestId('pose').getAttribute('data-fall'))
        expect(value()).toBeCloseTo(.5)
        act(() => jest.advanceTimersByTime(600))
        expect(value()).toBe(1)
        rerender(<svg><AnimatedRiders2D {...props}
            lifecycleMotions={[{ playerId: 0, kind: 'recover', startedAt: Date.now() - 1100, durationMs: 2200 }]}/></svg>)
        expect(value()).toBeCloseTo(.5)
        act(() => jest.advanceTimersByTime(1200))
        expect(value()).toBe(0)
        unmount()
    } finally { jest.useRealTimers() }
})
