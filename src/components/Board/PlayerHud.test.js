import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import MatchHud from './MatchHud'
import CloseButton from './CloseButton'
import PanelHeader from './PanelHeader'
import { MatchPreferencesContext, MatchLeaveContext, RulesPageContent, rulesReferenceState, rulesPageHref } from './MatchUtilities'
import PlayerSidebar from './PlayerSidebar'
import { BotHudContext } from './BotHud'
import useMediaQuery from '@mui/material/useMediaQuery'
import { setupR1 } from '../../game/r1/SurfKingR1'

jest.mock('@mui/material/useMediaQuery', () => ({ __esModule: true, default: jest.fn() }))
beforeEach(() => useMediaQuery.mockReturnValue(true))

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
        {show && <MatchHud round={<span>Round 1</span>} players={<button>Player 1</button>} event={event}/>}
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
    const frame = currentPlayer => <div className="surf-match"><MatchHud G={G} ctx={{ currentPlayer }}
        round={<span>Round 1</span>} players={<button>Focus player</button>} event={<div role="status">Storm</div>}/></div>
    const { rerender } = render(frame('1'))
    const toggle = screen.getByRole('button', { name: /Restore players, current Player 2/ })
    const list = document.getElementById(toggle.getAttribute('aria-controls'))
    const playerControl = screen.getByRole('button', { name: 'Focus player' })
    expect(list).toContainElement(playerControl)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle.querySelector('svg[data-direction]')).toHaveAttribute('data-direction', 'down')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAccessibleName(/Minimize players/)
    expect(toggle.querySelector('svg[data-direction]')).toHaveAttribute('data-direction', 'up')
    rerender(frame('2'))
    expect(toggle).toHaveAccessibleName(/current Player 3/)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(list).toContainElement(playerControl)
    expect(screen.getByRole('status')).toHaveTextContent('Storm')
})

test('collapsed mobile roster renders the identical current player card and its resources', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].energy = 2
    G.players[0].cards = []
    const focus = jest.fn()
    const frame = currentPlayer => <MatchHud G={G} ctx={{...ctx, currentPlayer}}
        players={<PlayerSidebar G={G} ctx={{...ctx, currentPlayer}} onFocusPlayer={focus}/>}/>
    const { rerender } = render(frame('0'))
    const card = screen.getByRole('button', { name: /Focus camera on Player 1, 2 of 5 energy, 0 cards/ })
    expect(card.querySelectorAll('[data-filled="true"]')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /Focus camera on Player 2/ })).not.toBeInTheDocument()
    fireEvent.click(card)
    expect(focus).toHaveBeenCalledWith(0)
    fireEvent.click(screen.getByRole('button', { name: /Restore players/ }))
    expect(screen.getByRole('button', { name: /Focus camera on Player 1, 2 of 5 energy, 0 cards/ })).toBe(card)
    expect(screen.getAllByRole('button', { name: /Focus camera on Player/ })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: /Minimize players/ }))
    rerender(frame('2'))
    expect(screen.getAllByRole('button', { name: /Focus camera on Player/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /Focus camera on Player 3/ })).toBeInTheDocument()
})

test('desktop starts expanded and permits the same collapse interaction', () => {
    useMediaQuery.mockReturnValue(false)
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    render(<MatchHud G={G} ctx={ctx} players={<PlayerSidebar G={G} ctx={ctx} onFocusPlayer={() => {}}/>}/>)
    expect(screen.getAllByRole('button', { name: /Focus camera on Player/ })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: /Minimize players/ }))
    expect(screen.getAllByRole('button', { name: /Focus camera on Player/ })).toHaveLength(1)
})

test('expanded bot controls remain outside the scrolling player list', () => {
    useMediaQuery.mockReturnValue(false)
    const ctx = { numPlayers: 5, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    const togglePaused = jest.fn()
    const hud = { paused: false, fast: false, activePlayerId: 1, status: 'Thinking', togglePaused, toggleFast: jest.fn() }
    render(<BotHudContext.Provider value={hud}><MatchHud G={G} ctx={ctx}
        players={<PlayerSidebar G={G} ctx={ctx} onFocusPlayer={() => {}}/>}/></BotHudContext.Provider>)
    const list = screen.getByLabelText('Round play order')
    const controls = screen.getByRole('group', { name: 'Bot controls' })
    expect(list.querySelectorAll('.r1-player-badge')).toHaveLength(5)
    expect(list).not.toContainElement(controls)
    expect(list.parentElement).toContainElement(controls)
    fireEvent.click(screen.getByRole('button', { name: 'Pause bots' }))
    expect(togglePaused).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Minimize players/ }))
    expect(screen.queryByRole('group', { name: 'Bot controls' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Restore players/ }))
    expect(screen.getByRole('group', { name: 'Bot controls' })).toBeInTheDocument()
})

test('match utilities expose only settings and edition rules without changing match state', () => {
    const setTheme = jest.fn(), onLeave = jest.fn()
    const G = { ruleset:'R1', players: {0:{position:0}}, atkDices:[6,3], defDices:[4] }
    const { container } = render(<MatchPreferencesContext.Provider value={{theme:'light',setTheme}}>
        <MatchLeaveContext.Provider value={onLeave}>
            <MatchHud section="utilities" G={G} ctx={{currentPlayer:'0'}}/>
        </MatchLeaveContext.Provider>
    </MatchPreferencesContext.Provider>)
    expect(screen.getByRole('group',{name:'Match utilities'}).querySelectorAll('button')).toHaveLength(2)
    expect(screen.queryByRole('button',{name:'Last dice result'})).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:'Rules'}))
    expect(screen.getByRole('dialog',{name:'Rules'})).toBeInTheDocument()
    expect(screen.getByRole('link',{name:'Open full rules in a new tab'})).toHaveAttribute('target','_blank')
    expect(screen.getByRole('region',{name:'Rules'})).toHaveTextContent('Maximum energy: 5.')
    fireEvent.click(screen.getByRole('button',{name:'Card library'}))
    expect(screen.getByRole('button',{name:'Tsunami'})).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Coconut'})).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:'Tsunami'}))
    expect(screen.getByRole('region',{name:'Tsunami'})).toHaveTextContent('loses up to 3 energy')
    expect(screen.getByRole('region',{name:'Tsunami'})).toHaveTextContent('Copies in the deck: 3')
    const close = screen.getByRole('button',{name:'Close match utility'})
    expect(close).toHaveClass('r1-close-button')
    expect(close.querySelector('svg')).not.toBeNull()
    fireEvent.click(close)
    expect(screen.queryByRole('region',{name:'Rules'})).not.toBeInTheDocument()
    expect(screen.getByRole('button',{name:'Rules'})).toHaveFocus()
    fireEvent.click(screen.getByRole('button',{name:'Settings'}))
    expect(screen.queryByRole('region',{name:'Rules'})).not.toBeInTheDocument()
    expect(screen.getByRole('button',{name:'Sunset'}).querySelector('svg')).toHaveAttribute('data-theme-icon','sunset')
    expect(screen.getByRole('button',{name:'Light'}).querySelector('svg')).toHaveAttribute('data-theme-icon','light')
    fireEvent.click(screen.getByRole('button',{name:'Sunset'}))
    expect(setTheme).toHaveBeenCalledWith('dark')
    expect(screen.queryByRole('button',{name:'3D'})).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:'Leave match'}))
    expect(onLeave).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(screen.getByRole('button',{name:'Sunset'}),{key:'Escape'})
    expect(screen.queryByRole('region',{name:'Settings'})).not.toBeInTheDocument()
    expect(screen.getByRole('button',{name:'Settings'})).toHaveFocus()
    expect(G.atkDices).toEqual([6,3])
})

test('isolated roster, status and utilities never mount unrelated widgets', () => {
    const G = { players: {0:{position:0}}, atkDices:[], defDices:[] }
    const frame = section => <MatchHud section={section} G={G} ctx={{currentPlayer:'0'}} round={<span>Round 1</span>} players={<button>Focus player</button>}/>
    const { rerender } = render(frame('players'))
    expect(screen.getByRole('button',{name:'Focus player'})).toBeInTheDocument()
    expect(screen.queryByText('Round 1')).not.toBeInTheDocument()
    expect(screen.queryByRole('group',{name:'Match utilities'})).not.toBeInTheDocument()
    rerender(frame('status'))
    expect(screen.getByText('Round 1')).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Focus player'})).not.toBeInTheDocument()
    expect(screen.queryByRole('group',{name:'Match utilities'})).not.toBeInTheDocument()
    rerender(frame('utilities'))
    expect(screen.getByRole('group',{name:'Match utilities'})).toBeInTheDocument()
    expect(screen.queryByText('Round 1')).not.toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Focus player'})).not.toBeInTheDocument()
})

test('roster preserves simultaneous protection details and attack target semantics', () => {
    useMediaQuery.mockReturnValue(false)
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[1].activeCard = [{ Name: 'Amulet' }, { Name: 'Hang loose' }]
    G.players[2].activeCard = [{ Name: 'Hang loose' }]
    const { container } = render(<MatchHud G={G} ctx={ctx} players={<PlayerSidebar G={G} ctx={ctx} targetPlayerIds={[0]} onFocusPlayer={() => {}}/>}/>)
    const full = screen.getByRole('button', { name: /Focus camera on Player 2/ })
    expect(full).toHaveAttribute('data-player-condition', 'protected')
    expect(full).toHaveAccessibleName(/Protected, Drop In shield/)
    expect(full.title).toMatch(/Protected.*Drop In shield/)
    expect(screen.getByRole('button', { name: /Focus camera on Player 3/ })).toHaveAttribute('data-player-condition', 'shielded')
    expect(container.querySelector('[data-attack-target="true"] .r1-player-avatar .sk-roster-target-marker')).not.toBeNull()
})

test('shared close control keeps native button semantics and the panel header reuses it', () => {
    const onClose = jest.fn()
    const { rerender } = render(<PanelHeader title="Example" closeLabel="Close example" onClose={onClose}/>)
    const button = screen.getByRole('button', {name:'Close example'})
    expect(button).toHaveClass('r1-close-button')
    expect(button).toHaveAttribute('type','button')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden','true')
    fireEvent.click(button)
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<CloseButton label="Close example" onClick={onClose} disabled/>)
    expect(screen.getByRole('button', {name:'Close example'})).toBeDisabled()
    fireEvent.click(screen.getByRole('button', {name:'Close example'}))
    expect(onClose).toHaveBeenCalledTimes(1)
})

test('standalone reference reuses the edition rules and shares no match state in its URL', () => {
    const G = { ...rulesReferenceState('dynamic','Dominion'), players: {0:{cards:[{Name:'Amulet'}]}}, matchID:'private' }
    const href = rulesPageHref(G,{theme:'dark',locale:'pt-PT'})
    const params = new URLSearchParams(href.split('?')[1])
    expect(Object.fromEntries(params)).toEqual({edition:'dynamic',format:'Dominion',theme:'dark',lang:'pt-PT'})
    expect(href).not.toContain('private')
    render(<RulesPageContent G={rulesReferenceState('dynamic','Dominion')}/>)
    expect(screen.getByRole('heading',{name:'Rules',level:1})).toBeInTheDocument()
    expect(screen.getByText('Reach the beach or be the last surfer standing.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:'Card library'}))
    expect(screen.getByRole('button',{name:'Tsunami'})).toBeInTheDocument()
})

test.each(['classic','fixed','dynamic'])('rules reuse the double-chevron movement symbol and applicable recovery cards (%s)', edition => {
    const { container } = render(<RulesPageContent G={rulesReferenceState(edition,'Race')}/>)
    const movement = container.querySelector('.sk-rule-steps > li:last-child .sk-rule-step-icon path')
    expect(movement).toHaveAttribute('d','m5 5 7 7-7 7m8-14 7 7-7 7')
    const recovery = container.querySelector('.sk-rule-recovery')
    if (edition === 'classic') {
        expect(recovery).toBeNull()
    } else {
        const cards = recovery.querySelectorAll('.sk-card-compact[data-card-tone="recovery"]')
        expect(cards).toHaveLength(2)
        expect(cards[0]).toHaveAttribute('data-card-art','recovery')
        expect(cards[1]).toHaveAttribute('aria-label','Lifeguard float')
        expect(recovery).toHaveTextContent('+1')
        expect(recovery).toHaveTextContent('+3')
        expect(recovery).toHaveTextContent('If you have the card')
    }
    fireEvent.click(screen.getByRole('button',{name:'Card library'}))
    expect(screen.queryByRole('button',{name:'Recovery',exact:true})).not.toBeInTheDocument()
})
