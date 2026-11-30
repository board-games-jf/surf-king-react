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
