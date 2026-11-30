import React from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import DiscardPanel from './DiscardPanel'

test('duplicate discard names retain individual selection, reset on reshuffle, and never offer gameplay commands', () => {
    const first = { Name: 'Stone', id: 'a' }
    const second = { Name: 'Stone', id: 'b' }
    const describe = jest.fn(name => name + ' effect')
    const onClose = jest.fn()
    const { rerender } = render(<DiscardPanel cards={[first, second]} describe={describe} onClose={onClose}/>)
    const panel = screen.getByRole('group', { name: 'Discarded cards' })
    const buttons = within(panel).getAllByRole('button', { name: 'Inspect discarded Stone' })
    fireEvent.click(buttons[1])
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('Stone effect')
    rerender(<DiscardPanel cards={[first, second, { Name: 'Energy x2', id: 'c' }]} describe={describe} onClose={onClose}/>)
    expect(within(panel).getAllByRole('button', { name: 'Inspect discarded Stone' })[1]).toHaveAttribute('aria-pressed', 'true')
    rerender(<DiscardPanel cards={[]} describe={describe} onClose={onClose}/>)
    expect(screen.queryByLabelText('Discarded card detail')).not.toBeInTheDocument()
    expect(panel).toHaveTextContent('No discarded cards')
    rerender(<DiscardPanel cards={[first, second]} describe={describe} onClose={onClose}/>)
    expect(screen.queryByLabelText('Discarded card detail')).not.toBeInTheDocument()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
})
