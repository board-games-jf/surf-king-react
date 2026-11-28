import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import HexInspector from './HexInspector'
test('selecting an option is read-only until explicitly confirmed; Escape closes', () => {
    const confirm = jest.fn(), close = jest.fn()
    const props = { info: { id: 22, title: 'Open water', entry: 'No terrain penalty.', action: 'Move here.', occupants: [] },
        options: [{ key: 'move', kind: 'move', label: 'Move', cost: 'Free', detail: 'End turn after movement' }],
        blocks: [], placement: { left: 8, top: 8, width: 300, maxHeight: 400, side: 'right' }, onConfirm: confirm, onClose: close }
    render(<HexInspector {...props}/>)
    expect(screen.getByLabelText('0 of 2 spaces occupied')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm move' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Move.*Free/ }))
    expect(confirm).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm move' }))
    expect(confirm).toHaveBeenCalledWith('move')
    fireEvent.keyDown(screen.getByLabelText('Hex information'), { key: 'Escape' })
    expect(close).toHaveBeenCalledTimes(1)
})

test('Drop In options identify each target with the shared player circle', () => {
    render(<HexInspector info={{ id: 7, title: 'Open water', entry: 'No terrain penalty.', action: 'Choose an action.', occupants: [] }} blocks={[]}
        options={[{ key: 'drop-1', kind: 'drop', playerId: 1, label: 'Drop In · Player 2', detail: 'Choose dice next' }]}
        placement={{ left: 8, top: 8, width: 300, maxHeight: 400, side: 'sheet' }} onConfirm={jest.fn()} onClose={jest.fn()}/>)
    const option = screen.getByRole('button', { name: /Drop In · Player 2/ })
    expect(option.querySelector('.r1-player-avatar')).toHaveTextContent('2')
    expect(within(option).queryByText(/Player 2/)).not.toBeInTheDocument()
})


test('Classic inspector uses its own capacity, energy cap and fixed dice without R1 odds', () => {
    const confirm = jest.fn()
    const info = { id: 22, title: 'Open water', entry: 'No terrain penalty.', action: 'Choose and confirm an action.',
        capacity: 1, energyCap: 4, edition: 'classic', full: true, occupant: { position: 1, energy: 3 },
        occupants: [{ position: 1, energy: 3, states: [], eligible: true }] }
    render(<HexInspector info={info} options={[{ key: 'drop-1', kind: 'drop', playerId: 1,
        label: 'Drop In · Player 2', detail: '4 attack dice vs 3 defense dice · ties favor defender', confirmLabel: 'Confirm Drop In' }]}
        blocks={[]} placement={{ left: 8, top: 8, width: 300, maxHeight: 400, side: 'sheet' }}
        onConfirm={confirm} onClose={jest.fn()}/>)
    expect(screen.getByLabelText('1 of 1 spaces occupied')).toBeInTheDocument()
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuemax', '4')
    fireEvent.click(screen.getByRole('button', { name: /Drop In · Player 2/ }))
    expect(screen.getByText('Fixed dice')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Choose dice' })).not.toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Drop In' }))
    expect(confirm).toHaveBeenCalledWith('drop-1')
})

test('Classic Stone shows a blocking obstacle and Jumping confirms removal, not movement', () => {
    const confirm = jest.fn()
    render(<HexInspector info={{ id: 22, title: 'Stone', entry: 'Blocks movement. Jumping can remove it.',
        action: 'Choose and confirm an action.', edition: 'classic', capacity: 1, energyCap: 4, occupants: [] }}
        options={[{ key: 'card', kind: 'card', label: 'Remove obstacle', detail: 'Use the selected card on this hex', confirmLabel: 'Confirm card' }]}
        blocks={[]} placement={{ left: 8, top: 8, width: 300, maxHeight: 400, side: 'sheet' }}
        onConfirm={confirm} onClose={jest.fn()}/>)
    expect(screen.getByText('Blocks movement')).toBeInTheDocument()
    expect(screen.queryByText('−1 · Once')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Remove obstacle/ }))
    expect(confirm).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm card' }))
    expect(confirm).toHaveBeenCalledWith('card')
})
