import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { useViewerHand, ViewerHand, ViewerHandToggle } from './ViewerHand'

const G = { players: { 0: { cards: [{ Name: 'Stone' }] }, 1: { cards: [{ Name: 'Amulet' }] } } }
function Frame({ currentPlayer, viewerPlayerId, controllers, botTurn = false, actionsLocked = false }) {
    const hand = useViewerHand(G, { currentPlayer }, controllers, viewerPlayerId, botTurn, actionsLocked)
    return <><output>{String(hand.canAct)}</output><ViewerHand hand={hand} describe={name => name + ' effect'}/><ViewerHandToggle hand={hand} cap={5}/></>
}

test('fixed human seat can read its own hand during another human turn', () => {
    const { rerender } = render(<Frame currentPlayer="0" viewerPlayerId={1}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const hand = screen.getByRole('group', { name: 'Player 2 hand' })
    expect(within(hand).getByText('Amulet')).toBeInTheDocument()
    expect(within(hand).queryByText('Stone')).not.toBeInTheDocument()
    fireEvent.click(within(hand).getByRole('button', { name: 'Inspect Amulet' }))
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Amulet effect')
    rerender(<Frame currentPlayer="1" viewerPlayerId={1}/>)
    expect(screen.queryByRole('group', { name: 'Player 2 hand' })).not.toBeInTheDocument()
    expect(screen.getByText('true')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Card information' })).not.toBeInTheDocument()
})

test('all-bot matches and explicitly missing viewer do not disclose private hands', () => {
    const { rerender } = render(<Frame currentPlayer="0" controllers={['hard','easy']} botTurn/>)
    expect(screen.queryByRole('button', { name: 'Show cards' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
    rerender(<Frame currentPlayer="0" viewerPlayerId={null}/>)
    expect(screen.queryByRole('button', { name: 'Show cards' })).not.toBeInTheDocument()
    expect(screen.getByText('false')).toBeInTheDocument()
})

test('changing hot-seat identity clears read-only disclosure', () => {
    const { rerender } = render(<Frame currentPlayer="0" actionsLocked/>)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByRole('group', { name: 'Player 1 hand' })).toBeInTheDocument()
    rerender(<Frame currentPlayer="1" actionsLocked/>)
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show cards' })).toBeInTheDocument()
})

test('hover, keyboard focus and reopening inspect without retaining stale details', () => {
    render(<Frame currentPlayer="0" viewerPlayerId={1}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const card = screen.getByRole('button', { name: 'Inspect Amulet' })
    fireEvent.mouseEnter(card)
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Amulet effect')
    fireEvent.click(screen.getByRole('button', { name: 'Close card information' }))
    expect(screen.queryByRole('status', { name: 'Card information' })).not.toBeInTheDocument()
    fireEvent.focus(card)
    expect(screen.getByRole('status', { name: 'Card information' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.queryByRole('status', { name: 'Card information' })).not.toBeInTheDocument()
})


test('empty read-only hand cannot open and becomes available when a card arrives', () => {
    const state = { players: { 0: { cards: [{ Name: 'Stone' }] }, 1: { cards: [] } } }
    function EmptyFrame() {
        const hand = useViewerHand(state, { currentPlayer: '0' }, undefined, 1, false, false, true)
        return <><ViewerHand hand={hand}/><ViewerHandToggle hand={hand} cap={5}/></>
    }
    const { rerender } = render(<EmptyFrame/>)
    const toggle = screen.getByRole('button', { name: 'Show cards' })
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveTextContent('0/5')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(screen.queryByRole('group', { name: 'Player 2 hand' })).not.toBeInTheDocument()
    state.players[1].cards = [{ Name: 'Amulet' }]
    rerender(<EmptyFrame/>)
    expect(screen.getByRole('button', { name: /^(Show|Hide) cards$/ })).toBeEnabled()
    state.players[1].cards = []
    rerender(<EmptyFrame/>)
    expect(screen.getByRole('button', { name: 'Show cards' })).toBeDisabled()
    expect(screen.queryByRole('group', { name: 'Player 2 hand' })).not.toBeInTheDocument()
})


test('compact inventory shows only the count and retains disclosure semantics', () => {
    const hand = { readOnly: true, player: { cards: [{ Name: 'Stone' }, { Name: 'Amulet' }] }, open: false, toggle: jest.fn() }
    const { rerender } = render(<ViewerHandToggle hand={hand} cap={5} compact/>)
    const toggle = screen.getByRole('button', { name: 'Show cards' })
    expect(toggle.querySelector('.r1-hand-count')).toHaveTextContent(/^2$/)
    expect(toggle.querySelector(':scope > svg')).toBeNull()
    expect(toggle).toHaveAttribute('title', 'Show cards')
    fireEvent.click(toggle)
    expect(hand.toggle).toHaveBeenCalledTimes(1)
    rerender(<ViewerHandToggle hand={{ ...hand, open: true }} cap={5} compact/>)
    const expanded = screen.getByRole('button', { name: 'Hide cards' })
    expect(expanded).toHaveAttribute('aria-expanded', 'true')
    expect(expanded).not.toHaveAttribute('title')
    rerender(<ViewerHandToggle hand={{ ...hand, open: true }} cap={5}/>)
    expect(screen.getByRole('button', { name: 'Hide cards' })).toHaveAttribute('title', 'Hide cards')
})
