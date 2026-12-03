import React, { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ControllerCarousel } from './PlayerControllerPicker'
import { visibleControllerCount, visibleControllerOptions, controllerAfterClick } from './controllerCarouselLayout'

function Example({ disabled = false, botsOnly = false }) {
    const [value, setValue] = useState('hard')
    return <ControllerCarousel value={value} onChange={setValue} label="Player 2" disabled={disabled} botsOnly={botsOnly}/>
}

test('cycles the four controller IDs by clicking the selected compact card', () => {
    render(<Example/>)
    const control = screen.getByRole('group', { name: 'Player 2' })
    expect(control).toHaveAttribute('data-controller', 'hard')
    for (const value of ['human', 'easy', 'medium', 'hard']) {
        fireEvent.click(control.querySelector('[aria-pressed="true"]'))
        expect(control).toHaveAttribute('data-controller', value)
    }
    expect(control.querySelectorAll('.sk-controller-step')).toHaveLength(0)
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
    fireEvent.click(control.querySelector('[aria-pressed="true"]'))
    expect(control).toHaveAttribute('data-controller', 'easy')
    expect(within(control).getByRole('button', { name: /Easy bot/ })).toBeEnabled()
})

test('uses the maximum number of options fitting the available width', () => {
    for (const [width, count] of [[112,1],[227,1],[228,2],[343,2],[344,3],[459,3],[460,4],[900,4]]) {
        expect(visibleControllerCount(width,4)).toBe(count)
    }
    expect(visibleControllerCount(344,3)).toBe(3)
    expect(visibleControllerCount(0,3)).toBe(1)
})
test('visible options always retain the selected controller', () => {
    const options = ['human','easy','medium','hard']
    for (let count = 1; count <= 4; count++) for (const value of options) {
        const visible = visibleControllerOptions(options,value,count)
        expect(visible).toHaveLength(count)
        expect(visible).toContain(value)
    }
})

test('direct selection, compact cycling and full-width idempotence', () => {
    const options = ['human','easy','medium','hard']
    expect(controllerAfterClick(options,'hard','easy',4)).toBe('easy')
    expect(controllerAfterClick(options,'hard','hard',4)).toBe('hard')
    expect(controllerAfterClick(options,'hard','hard',3)).toBe('human')
    expect(controllerAfterClick(options,'easy','easy',1)).toBe('medium')
    expect(controllerAfterClick(options.slice(1),'hard','hard',1)).toBe('easy')
})
