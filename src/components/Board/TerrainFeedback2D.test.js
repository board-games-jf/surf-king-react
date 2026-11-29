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

test('card feedback uses the same public outcome in 2D and 3D', () => {
    const cue = { kind: 'card', key: 'card:2', playerId: 0, targetId: 1,
        name: 'Big wave', direction: 'loss', amount: 1 }
    const { rerender } = render(<TerrainFeedback2D cue={cue}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Big wave')
    expect(screen.getByRole('status')).toHaveTextContent('−1 energy')
    rerender(<TerrainFeedback2D cue={cue} viewMode="3d"/>)
    expect(screen.getByRole('status')).toHaveTextContent('−1 energy')
    rerender(<TerrainFeedback2D cue={{ kind: 'card', key: 'card:3', playerId: 2,
        name: 'Tsunami', affected: [0, 1], amount: 0 }}/>)
    expect(screen.getByRole('status')).toHaveTextContent('2 affected · P1, P2')
    expect(screen.getByRole('status')).not.toHaveTextContent('energy')
})

test('combat, fall and recovery use the same public cue in both views', () => {
    const cue = { key: 'combat:1', kind: 'combat', attackerId: 0, defenderId: 1,
        attackerLoss: 1, defenderLoss: 2, attackerDice: [6, 2], defenderDice: [5, 4] }
    const { rerender } = render(<TerrainFeedback2D cue={cue}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Drop In')
    expect(screen.getByRole('status')).toHaveTextContent('−1 energy')
    expect(screen.getByRole('status')).toHaveTextContent('−2 energy')
    expect(screen.getByLabelText('Attack dice')).toHaveTextContent('6 · 2')
    rerender(<TerrainFeedback2D cue={cue} viewMode="3d"/>)
    expect(screen.getByRole('status')).toHaveTextContent('−2 energy')
    rerender(<TerrainFeedback2D cue={{ key: 'life:1:fall', kind: 'fall', riders: [{ playerId: 1 }] }}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Fell off the board')
    rerender(<TerrainFeedback2D cue={{ key: 'life:2:recover', kind: 'recover', riders: [{ playerId: 1, amount: 1 }] }}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Recovered')
    expect(screen.getByRole('status')).toHaveTextContent('+1 energy')
})

test('victory notice distinguishes beach and Dominion in both views', () => {
    const cue = { key: 'victory:0', kind: 'victory', playerId: 0, reason: 'beach' }
    const { rerender } = render(<TerrainFeedback2D cue={cue}/>)
    expect(screen.getByRole('status')).toHaveTextContent('Player 1 wins!')
    expect(screen.getByRole('status')).toHaveTextContent('Reached the beach.')
    rerender(<TerrainFeedback2D cue={{ ...cue, reason: 'dominion' }} viewMode="3d"/>)
    expect(screen.getByRole('status')).toHaveTextContent('Last surfer standing.')
    expect(screen.getByRole('status')).not.toHaveTextContent('Reached the beach.')
})
