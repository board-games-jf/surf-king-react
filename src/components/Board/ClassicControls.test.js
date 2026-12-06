import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import ClassicControls from './ClassicControls'
import { SurfboardHudContext } from './PlayerControlDock'
import { setup } from '../../game/SurfKingGame'

test('Classic shows actual four-energy cap, fixed ordinals, hand counts and only the current hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Energy' }, { Name: 'Jumping' }]
    G.players[1].cards = [{ Name: 'Swimming fin' }]
    const onCard = jest.fn(), onFocusPlayer = jest.fn()
    render(<ClassicControls G={G} ctx={ctx} moves={{ pass: jest.fn() }} onCard={onCard} onFocusPlayer={onFocusPlayer}/>)
    expect(screen.getByRole('button', { name: /Player 1, 4 of 4 energy, 2 cards/ })).toHaveTextContent('1st')
    expect(screen.getByRole('button', { name: /Player 2, 4 of 4 energy, 1 cards/ })).toHaveTextContent('2nd')
    expect(screen.queryByRole('button', { name: 'Swimming fin' })).not.toBeInTheDocument()
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(dock).toContainElement(screen.getByRole('group', { name: /Your resources: Player 1/ }))
    expect(dock).toContainElement(screen.getByRole('button', { name: 'Skip' }))
    expect(dock.querySelectorAll('.r1-glass')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Jumping' }))
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Remove an eligible obstacle.')
    expect(onCard).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Jumping' }))
    expect(onCard).toHaveBeenCalledWith(G.players[0].cards[1], 1)
    fireEvent.click(screen.getByRole('button', { name: /Player 2, 4 of 4 energy/ }))
    expect(onFocusPlayer).toHaveBeenCalledWith(1)
})
test('Classic opening phase has no card or pass action', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseA', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].cards = [{ Name: 'Energy' }]
    render(<ClassicControls G={G} ctx={ctx} moves={{ pass: jest.fn() }}/>)
    expect(screen.getByRole('button', { name: 'Energy' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Energy' }))
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Gain 1 energy, up to 4.')
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
})

test('marks a newly received duplicate in the Classic hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Energy' }]
    const props = { G, ctx, moves: {}, onCard: jest.fn() }
    const { rerender } = render(<ClassicControls {...props}/>)
    G.players[0].cards = [...G.players[0].cards, { Name: 'Energy' }]
    rerender(<ClassicControls {...props}/>)
    const cards = screen.getByLabelText("Current player's hand").querySelectorAll('[data-new-card="true"]')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveTextContent('New')
})

test('autonomous Classic turns preserve public counters and hide the private hand and controls', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Energy' }, { Name: 'Jumping' }]
    render(<ClassicControls G={G} ctx={ctx} moves={{ pass: jest.fn() }} botTurn controllers={['medium', 'human']} rollingDrop/>)
    expect(screen.getByRole('button', { name: /Player 1, 4 of 4 energy, 2 cards.*Medium bot/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Energy' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Rolling dice' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: /Your resources: Player 2, 4 of 4 energy/ })).toHaveTextContent('Waiting for your turn')
})


test('waiting Classic viewer can inspect only their own cards without invoking moves', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.currentMove = 'use_card'
    G.players[0].cards = [{ Name: 'Energy' }]
    G.players[1].cards = [{ Name: 'Jumping' }]
    const onCard = jest.fn(), pass = jest.fn()
    const props = { G, ctx, moves: { pass }, onCard, controllers: ['hard','human'], viewerPlayerId: 1 }
    const { rerender } = render(<ClassicControls {...props} botTurn/>)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const hand = screen.getByRole('group', { name: 'Player 2 hand' })
    expect(hand).toHaveTextContent('Jumping')
    expect(hand).not.toHaveTextContent('Energy')
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Jumping' }))
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Remove an eligible obstacle.')
    expect(onCard).not.toHaveBeenCalled()
    expect(pass).not.toHaveBeenCalled()
    rerender(<ClassicControls {...props} ctx={{...ctx, currentPlayer: '1'}}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Jumping' }))
    expect(onCard).toHaveBeenCalledWith(G.players[1].cards[0], 0)
})

test('marks a card received by the waiting viewer without exposing the acting hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].cards = [{ Name: 'Energy' }]
    G.players[1].cards = [{ Name: 'Jumping' }]
    const props = { G, ctx, moves: {}, controllers: ['hard', 'human'], viewerPlayerId: 1, botTurn: true }
    const { rerender } = render(<ClassicControls {...props}/>)
    G.players[1].cards = [...G.players[1].cards, { Name: 'Stone' }]
    rerender(<ClassicControls {...props}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const hand = screen.getByRole('group', { name: 'Player 2 hand' })
    expect(hand).not.toHaveTextContent('Energy')
    expect(hand.querySelector('[data-new-card="true"]')).toHaveTextContent('Stone')
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Stone' }))
    expect(hand.querySelector('[data-new-card="true"]')).toBeNull()
})


test('Classic discard inspection uses Classic effects without calling a move', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.discardedCards = [{ Name: 'Stone' }, { Name: 'Energy x2' }]
    const onCard = jest.fn(), pass = jest.fn()
    render(<ClassicControls G={G} ctx={ctx} moves={{ pass }} onCard={onCard}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Discard 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Inspect discarded Energy x2' }))
    expect(screen.getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('Gain 2 energy, up to 4.')
    fireEvent.click(screen.getByRole('button', { name: 'Inspect discarded Stone' }))
    expect(screen.getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('blocks normal movement')
    expect(onCard).not.toHaveBeenCalled()
    expect(pass).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close discarded cards' }))
    expect(screen.queryByLabelText('Discarded cards')).not.toBeInTheDocument()
})


test('Classic dice label the combat roles and preserve zero-valued dice', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.atkDices = [5, 0]
    G.defDices = [2, 0]
    render(<ClassicControls G={G} ctx={ctx} moves={{}}/>)
    expect(screen.getByText('Attacker 5 · 0 / Defender 2 · 0')).toBeInTheDocument()
})


test('Classic surfboard opens only the waiting viewer hand and retains Classic capacity', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].cards = [{ Name: 'Energy' }]
    G.players[1].cards = [{ Name: 'Jumping' }]
    const onCard = jest.fn()
    render(<SurfboardHudContext.Provider value={true}><ClassicControls G={G} ctx={ctx} moves={{}} onCard={onCard}
        viewerPlayerId={1} initialHandOpen initialInspectionIndex={0}/></SurfboardHudContext.Provider>)
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(dock.querySelector('.sk-personal-resources')).toBeNull()
    expect(dock.querySelector('.sk-surfboard-core')).toHaveAttribute('data-compact', 'true')
    expect(screen.getByRole('button', { name: /Focus camera on Player 2, 4 of 4 energy.*You/ })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Player 2 hand' })).not.toHaveTextContent('Energy')
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Jumping')
    expect(onCard).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByRole('group', { name: 'Player 2 hand' })).not.toBeInTheDocument()
})


test('current Classic active inventory can close, reopen and cannot open an empty hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].cards = [{ Name: 'Energy' }]
    const frame = () => <SurfboardHudContext.Provider value={true}><ClassicControls G={G} ctx={ctx} moves={{}} viewerPlayerId={0}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText("Current player's hand")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText("Current player's hand")).toBeInTheDocument()
    G.players[0].cards = []
    rerender(frame())
    expect(screen.getByRole('button', { name: 'Show cards' })).toBeDisabled()
    expect(screen.queryByLabelText("Current player's hand")).not.toBeInTheDocument()
})


test('current Classic result and hand disclosures replace each other', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].cards = [{ Name: 'Energy' }]
    G.atkDices = [5]
    G.defDices = [2]
    render(<SurfboardHudContext.Provider value={true}><ClassicControls G={G} ctx={ctx} moves={{}} viewerPlayerId={0}/></SurfboardHudContext.Provider>)
    const result = () => screen.queryByText('Attacker 5 / Defender 2')
    const dice = screen.getByRole('button', { name: 'Dice result' })
    expect(result()).toBeInTheDocument()
    expect(screen.queryByLabelText("Current player's hand")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(result()).not.toBeInTheDocument()
    expect(screen.getByLabelText("Current player's hand")).toBeInTheDocument()
    fireEvent.click(dice)
    expect(result()).toBeInTheDocument()
    fireEvent.click(dice)
    expect(result()).not.toBeInTheDocument()
    expect(dice).toHaveAttribute('aria-expanded','false')
    fireEvent.click(dice)
    expect(result()).toBeInTheDocument()
    expect(screen.queryByLabelText("Current player's hand")).not.toBeInTheDocument()
})


test('current Classic puts legal Skip in the nose and keeps inventory in the tail', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    const onPass = jest.fn()
    const frame = () => <SurfboardHudContext.Provider value={true}><ClassicControls G={G} ctx={ctx} moves={{ pass: onPass }} onPass={onPass} viewerPlayerId={0}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(dock.querySelector('.sk-surfboard-inventory')).toContainElement(screen.getByRole('button', { name: /^(Show|Hide) cards$/ }))
    const pass = screen.getByRole('button', { name: 'Skip' })
    expect(dock.querySelector('.sk-surfboard-finish')).toContainElement(pass)
    expect(pass).toHaveTextContent('')
    fireEvent.click(pass)
    expect(onPass).toHaveBeenCalledTimes(1)
    ctx.phase = 'phaseA'
    rerender(frame())
    expect(dock.querySelector('.sk-surfboard-finish')).toBeNull()
})

test('live Classic tabletop feedback automatically opens the report after confrontation', () => {
    const ctx={numPlayers:2,currentPlayer:'0',phase:'phaseB',random:{Number:()=>.3}}
    const G=setup(ctx); G.atkDices=[5,0]; G.defDices=[2,0]
    const frame = combatAnimating => <SurfboardHudContext.Provider value={true}><ClassicControls G={G} ctx={ctx} moves={{}} viewerPlayerId={0} tabletopResults combatAnimating={combatAnimating}/></SurfboardHudContext.Provider>
    const {rerender}=render(frame(true))
    expect(screen.queryByText('Attacker 5 · 0 / Defender 2 · 0')).not.toBeInTheDocument()
    rerender(frame(false))
    expect(screen.getByText('Attacker 5 · 0 / Defender 2 · 0')).toBeInTheDocument()
    const dice = screen.getByRole('button',{name:'Dice result'})
    fireEvent.click(dice)
    expect(screen.queryByText('Attacker 5 · 0 / Defender 2 · 0')).not.toBeInTheDocument()
    fireEvent.click(dice)
    expect(screen.getByText('Attacker 5 · 0 / Defender 2 · 0')).toBeInTheDocument()
})
