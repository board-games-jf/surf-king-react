import React from 'react'
import { render, screen } from '@testing-library/react'
import TerrainFeedback2D from './TerrainFeedback2D'

test('2D displays only fresh public outcomes, with the actual route and gain/loss', () => {
    const route = { id: 1, playerId: 0, from: 15, via: 22, to: 29 }
    const { rerender } = render(<TerrainFeedback2D route={route}/>)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    rerender(<TerrainFeedback2D route={{ ...route, id: 2 }} energy={{ id: 2, playerId: 0, source: 'Shark', amount: 1, direction: 'loss' }}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Cyclone · Redirected')
    expect(screen.getByRole('status')).toHaveTextContent('23')
    expect(screen.getByRole('status')).toHaveTextContent('30')
    expect(screen.getByRole('status')).toHaveTextContent('−1 energy')
})
