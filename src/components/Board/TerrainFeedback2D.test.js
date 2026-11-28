import React from 'react'
import { render, screen } from '@testing-library/react'
import TerrainFeedback2D from './TerrainFeedback2D'

test('both views display the same ordered public cue without owning a timer', () => {
    const route = { kind: 'route', key: 'route:1', playerId: 0, from: 15, via: 22, to: 29 }
    const { rerender } = render(<TerrainFeedback2D cue={null}/>)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    rerender(<TerrainFeedback2D cue={route}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Cyclone · Redirected')
    expect(screen.getByRole('status')).toHaveTextContent('23')
    expect(screen.getByRole('status')).toHaveTextContent('30')
    rerender(<TerrainFeedback2D cue={route} viewMode="3d"/>)
    expect(screen.getByRole('status')).toHaveAttribute('data-view', '3d')
    rerender(<TerrainFeedback2D cue={{ kind: 'energy', key: 'energy:2', playerId: 1, source: 'Shark', amount: 1, direction: 'loss' }}/>)
    expect(screen.getByRole('status')).toHaveTextContent('−1 energy')
    expect(screen.getByRole('status')).not.toHaveTextContent('Cyclone')
    rerender(<TerrainFeedback2D cue={null}/>)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
