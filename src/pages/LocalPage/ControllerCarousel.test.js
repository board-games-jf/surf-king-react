import React, { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ControllerCarousel } from './PlayerControllerPicker'
import { controllerLayout, controllerAfterClick } from './controllerCarouselLayout'

function Example({ disabled = false, botsOnly = false, onChange }) {
    const [value, setValue] = useState('hard')
    return <ControllerCarousel value={value} onChange={next => { onChange?.(next); setValue(next) }} label="Player 2" disabled={disabled} botsOnly={botsOnly}/>
}

test('every visible choice selects its own value, including in the narrow layout', () => {
    const onChange = jest.fn()
    render(<Example onChange={onChange}/>)
    const control = screen.getByRole('group', { name: 'Player 2' })
    expect(within(control).getAllByRole('button')).toHaveLength(4)
    for (const [label, value] of [['Medium bot','medium'], ['Easy bot','easy'], ['Human','human'], ['Hard bot','hard']]) {
        const option = within(control).getByRole('button', { name: label })
        fireEvent.click(option)
        expect(control).toHaveAttribute('data-controller', value)
        expect(option).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(option)
        expect(control).toHaveAttribute('data-controller', value)
    }
    expect(onChange.mock.calls).toEqual([['medium'], ['easy'], ['human'], ['hard']])
})

test('locked seats do not emit controller changes', () => {
    const onChange = jest.fn()
    render(<ControllerCarousel value="human" label="Locked seat" onChange={onChange} disabled/>)
    for (const button of screen.getAllByRole('button')) {
        expect(button).toBeDisabled()
        fireEvent.click(button)
    }
    expect(onChange).not.toHaveBeenCalled()
})

test('bots-only chooser offers all three bots and no human', () => {
    render(<Example botsOnly/>)
    const control = screen.getByRole('group', { name: 'Player 2' })
    expect(within(control).getAllByRole('button')).toHaveLength(3)
    expect(within(control).queryByRole('button', { name: 'Human' })).not.toBeInTheDocument()
    fireEvent.click(within(control).getByRole('button', { name: 'Easy bot' }))
    expect(control).toHaveAttribute('data-controller', 'easy')
})

test('density and columns adapt without hiding choices', () => {
    for (const [width, density, columns] of [[80,'compact',1],[100,'compact',2],[203,'compact',2],[204,'compact',4],[459,'compact',4],[460,'full',4],[900,'full',4]]) {
        expect(controllerLayout(width,4)).toEqual({ density, columns })
    }
    expect(controllerLayout(152,3)).toEqual({ density:'compact', columns:3 })
    expect(controllerLayout(344,3)).toEqual({ density:'full', columns:3 })
})

test('selection never depends on width or current option position', () => {
    const options = ['human','easy','medium','hard']
    for (const value of options) for (const clicked of options) {
        expect(controllerAfterClick(options,value,clicked)).toBe(clicked)
    }
    expect(controllerAfterClick(options,'hard','unknown')).toBe('hard')
})
