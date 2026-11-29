import React from 'react'
import { act, render, screen } from '@testing-library/react'
import PlayerHud from './PlayerHud'

test('measures only the persistent roster and cleans up the mobile spacing', () => {
    let height = 120, resize
    const previous = global.ResizeObserver
    const disconnect = jest.fn()
    global.ResizeObserver = class {
        constructor(callback) { resize = callback }
        observe() {}
        disconnect() { disconnect() }
    }
    const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        return this.classList.contains('sk-player-hud-roster')
            ? { top: 10, bottom: 10 + height, height }
            : { top: 0, bottom: 800, height: 800 }
    })
    const frame = (event, show = true) => <div className="surf-match" data-testid="match">
        {show && <PlayerHud round={<span>Round 1</span>} players={<button>Player 1</button>} event={event}/>}
    </div>
    try {
        const { rerender, unmount } = render(frame(null))
        const match = screen.getByTestId('match')
        expect(match.style.getPropertyValue('--sk-mobile-roster-end')).toBe('134px')
        rerender(frame(<div role="status">Storm</div>))
        expect(screen.getByRole('status')).toBeInTheDocument()
        expect(screen.getByRole('status').closest('.sk-player-hud-roster')).toBeNull()
        expect(match.style.getPropertyValue('--sk-mobile-roster-end')).toBe('134px')
        height = 180
        act(() => resize())
        expect(match.style.getPropertyValue('--sk-mobile-roster-end')).toBe('194px')
        height = 0
        act(() => resize())
        expect(match.style.getPropertyValue('--sk-mobile-roster-end')).toBe('')
        height = 180
        act(() => resize())
        rerender(frame(null, false))
        expect(match.style.getPropertyValue('--sk-mobile-roster-end')).toBe('')
        expect(disconnect).toHaveBeenCalled()
        unmount()
    } finally {
        rect.mockRestore()
        global.ResizeObserver = previous
    }
})
