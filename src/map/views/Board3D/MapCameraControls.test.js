import React, { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import useMediaQuery from '@mui/material/useMediaQuery'
import MapCameraControls from './MapCameraControls'

jest.mock('@mui/material/useMediaQuery', () => ({ __esModule: true, default: jest.fn() }))

function fixture(compact) {
    useMediaQuery.mockReturnValue(compact)
    const scene = { current: { resetCamera: jest.fn(), zoom: jest.fn(), orbit: jest.fn() } }
    const switchView = jest.fn()
    function Frame() {
        const [showIds, setShowIds] = useState(true)
        return <MapCameraControls scene={scene} showIds={showIds} onToggleIds={() => setShowIds(value => !value)}
            viewToggle={<button onClick={switchView}>2D</button>}/>
    }
    return { ...render(<Frame/>), scene: scene.current, switchView }
}

test('small screens start collapsed and retain camera and number state when restored', () => {
    const { scene, switchView } = fixture(true)
    const toggle = screen.getByRole('button', { name: 'Show map controls' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument()
    expect(document.getElementById(toggle.getAttribute('aria-controls'))).not.toBeVisible()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rotate left' }))
    fireEvent.click(screen.getByRole('button', { name: 'Numbers' }))
    expect(scene.zoom).toHaveBeenCalledWith(1 / 1.25)
    expect(scene.orbit).toHaveBeenCalledWith(-Math.PI / 8, 0)
    fireEvent.click(toggle)
    expect(scene.resetCamera).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: '2D' })).not.toBeInTheDocument()
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Numbers' })).toHaveAttribute('aria-pressed', 'false')
    expect(scene.zoom).toHaveBeenCalledTimes(1)
    expect(scene.orbit).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: '2D' }))
    expect(switchView).toHaveBeenCalledTimes(1)
})

test('desktop starts expanded; Escape hides tools and restores focus', () => {
    const { scene } = fixture(false)
    const toggle = screen.getByRole('button', { name: 'Hide map controls' })
    const zoom = screen.getByRole('button', { name: 'Zoom out' })
    zoom.focus()
    fireEvent.keyDown(zoom, { key: 'Escape' })
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Reset view' }))
    expect(scene.resetCamera).toHaveBeenCalledTimes(1)
})

test('shared utility host exposes only the applicable 2D view control and supports a controlled disclosure', () => {
    useMediaQuery.mockReturnValue(false)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const switchView = jest.fn()
    function Frame() {
        const [expanded, setExpanded] = useState(false)
        return <MapCameraControls mapTools={{host, expanded, onExpandedChange: setExpanded}}
            viewToggle={<button onClick={switchView}>3D</button>}/>
    }
    const result = render(<Frame/>)
    try {
        const toggle = screen.getByRole('button', { name: 'Show map controls' })
        expect(host).toContainElement(toggle)
        fireEvent.click(toggle)
        fireEvent.click(screen.getByRole('button', { name: '3D' }))
        expect(switchView).toHaveBeenCalledTimes(1)
        expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument()
        fireEvent.click(toggle)
        expect(screen.queryByRole('button', { name: '3D' })).not.toBeInTheDocument()
    } finally {
        result.unmount()
        host.remove()
    }
})
