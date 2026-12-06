import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import CloseButton from './CloseButton'
import PanelHeader from './PanelHeader'

function touch(button, type) {
    // JSDOM may not provide PointerEvent; React reads pointerType from the native event.
    const event = new Event(type, { bubbles: true })
    Object.defineProperty(event, 'pointerType', { value: 'touch' })
    fireEvent(button, event)
}

test('touch feedback is transient and a native click is the only activation', () => {
    const onClick = jest.fn()
    render(<CloseButton label="Dismiss" onClick={onClick}/>)
    const button = screen.getByRole('button', { name: 'Dismiss' })
    expect(button).not.toHaveAttribute('data-touch-pressed')
    touch(button, 'pointerdown')
    expect(button).toHaveAttribute('data-touch-pressed', 'true')
    expect(onClick).not.toHaveBeenCalled()
    touch(button, 'pointerup')
    expect(button).not.toHaveAttribute('data-touch-pressed')
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
})

test.each(['pointercancel', 'lostpointercapture'])('clears pressed feedback on %s without activation', type => {
    const onClick = jest.fn()
    render(<CloseButton label="Dismiss" onClick={onClick}/>)
    const button = screen.getByRole('button', { name: 'Dismiss' })
    touch(button, 'pointerdown')
    expect(button).toHaveAttribute('data-touch-pressed', 'true')
    touch(button, type)
    expect(button).not.toHaveAttribute('data-touch-pressed')
    expect(onClick).not.toHaveBeenCalled()
})

test('disabling during a touch clears the state and prevents activation', () => {
    const onClick = jest.fn()
    const { rerender } = render(<CloseButton label="Dismiss" onClick={onClick}/>)
    const button = screen.getByRole('button', { name: 'Dismiss' })
    touch(button, 'pointerdown')
    rerender(<CloseButton label="Dismiss" onClick={onClick} disabled/>)
    expect(button).toBeDisabled()
    expect(button).not.toHaveAttribute('data-touch-pressed')
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    rerender(<CloseButton label="Dismiss" onClick={onClick}/>)
    expect(button).not.toHaveAttribute('data-touch-pressed')
})

test('panel Back and Close share transient touch feedback and distinct actions', () => {
    const onBack = jest.fn(), onClose = jest.fn()
    const { rerender } = render(<PanelHeader title="Choose dice" backLabel="Go back" onBack={onBack} closeLabel="Dismiss" onClose={onClose}/>)
    const back = screen.getByRole('button', { name: 'Go back' })
    const close = screen.getByRole('button', { name: 'Dismiss' })
    for (const button of [back, close]) {
        expect(button).toHaveClass('r1-close-button', 'r1-panel-header-action')
        touch(button, 'pointerdown')
        expect(button).toHaveAttribute('data-touch-pressed', 'true')
        touch(button, 'pointercancel')
        expect(button).not.toHaveAttribute('data-touch-pressed')
    }
    expect(onBack).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(close)
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<PanelHeader title="Knockdown!" closeLabel="Dismiss" onClose={onClose}/>)
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeEnabled()
})
