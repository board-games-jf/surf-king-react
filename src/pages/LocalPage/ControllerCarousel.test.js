import React, { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ControllerCarousel } from './PlayerControllerPicker'

function Example({ disabled = false, botsOnly = false }) {
    const [value, setValue] = useState('hard')
    return <ControllerCarousel value={value} onChange={setValue} label="Player 2" disabled={disabled} botsOnly={botsOnly}/>
}

test('cycles the four controller IDs in both directions and wraps', () => {
    render(<Example/>)
    const control = screen.getByRole('group', { name: 'Player 2' })
    expect(control).toHaveAttribute('data-controller', 'hard')
    for (const [label, value] of [['Human', 'human'], ['Easy bot', 'easy'], ['Medium bot', 'medium'], ['Hard bot', 'hard']]) {
        fireEvent.click(within(control).getByRole('button', { name: 'Next: ' + label }))
        expect(control).toHaveAttribute('data-controller', value)
    }
    fireEvent.click(within(control).getByRole('button', { name: 'Previous: Medium bot' }))
    expect(control).toHaveAttribute('data-controller', 'medium')
})

test('locked seats do not emit controller changes', () => {
    const onChange = jest.fn()
    render(<ControllerCarousel value="human" label="Locked seat" onChange={onChange} disabled/>)
    const buttons = screen.getAllByRole('button')
    for (const button of buttons) { expect(button).toBeDisabled(); fireEvent.click(button) }
    expect(onChange).not.toHaveBeenCalled()
})

test('bots-only carousel never offers a human controller', () => {
    render(<Example botsOnly/>)
    const control = screen.getByRole('group', { name: 'Player 2' })
    fireEvent.click(within(control).getByRole('button', { name: 'Next: Easy bot' }))
    expect(control).toHaveAttribute('data-controller', 'easy')
    expect(within(control).getByRole('button', { name: 'Previous: Hard bot' })).toBeEnabled()
})
