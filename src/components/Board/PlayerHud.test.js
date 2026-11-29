import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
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

test('mobile roster toggle preserves player controls and restores them with the shared chevron', () => {
    const G = { players: { 0: { position: 0 }, 1: { position: 1 }, 2: { position: 2 } } }
    const frame = currentPlayer => <div className="surf-match"><PlayerHud G={G} ctx={{ currentPlayer }}
        round={<span>Round 1</span>} players={<button>Focus player</button>} event={<div role="status">Storm</div>}/></div>
    const { rerender } = render(frame('1'))
    const toggle = screen.getByRole('button', { name: /Restore players, current Player 2/ })
    const list = document.getElementById(toggle.getAttribute('aria-controls'))
    const playerControl = screen.getByRole('button', { name: 'Focus player' })
    expect(list).toContainElement(playerControl)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle.querySelector('svg')).toHaveAttribute('data-direction', 'down')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAccessibleName(/Minimize players/)
    expect(toggle.querySelector('svg')).toHaveAttribute('data-direction', 'up')
    rerender(frame('2'))
    expect(toggle).toHaveAccessibleName(/current Player 3/)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(list).toContainElement(playerControl)
    expect(screen.getByRole('status')).toHaveTextContent('Storm')
})
