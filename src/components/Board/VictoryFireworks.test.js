import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import VictoryFireworks from './VictoryFireworks'
import { MAX_FIREWORK_BURSTS } from './victoryFireworkParticles'

test('repeatable fireworks overlap, remain bounded and clean up', () => {
    const { unmount } = render(<VictoryFireworks playerId="2"/>)
    const launch = screen.getByRole('button', { name: 'Launch fireworks' })
    for (let i = 0; i < 20; i++) fireEvent.click(launch)
    const bursts = screen.getAllByTestId('victory-firework-burst')
    expect(bursts).toHaveLength(MAX_FIREWORK_BURSTS)
    fireEvent.animationEnd(bursts[0].firstChild)
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(MAX_FIREWORK_BURSTS)
    fireEvent.animationEnd(bursts[0])
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(MAX_FIREWORK_BURSTS - 1)
    unmount()
    expect(screen.queryByTestId('victory-fireworks')).not.toBeInTheDocument()
})

test('reduced motion offers a stationary starburst', () => {
    render(<VictoryFireworks playerId="0" reduced/>)
    fireEvent.click(screen.getByRole('button', { name: 'Launch fireworks' }))
    expect(screen.getByTestId('victory-firework-burst')).toHaveClass('sk-firework-reduced')
})

test('automatic fireworks launch once and manual repetition remains available', () => {
    const { rerender } = render(<VictoryFireworks playerId="1" automatic reduced/>)
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    rerender(<VictoryFireworks playerId="1" automatic reduced/>)
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Launch fireworks' }))
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(2)
})
