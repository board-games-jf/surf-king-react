import React from 'react'
import { render, screen } from '@testing-library/react'
import RoundStatus from './RoundStatus'
import { setup } from '../../game/SurfKingGame'

test('shared Classic round status uses actual fixed initiative and completed turns', () => {
    const ctx = { numPlayers: 3, currentPlayer: '1', phase: 'phaseB', random: { Number: () => .3 } }
    const G = setup(ctx)
    G.players[0].played = true
    render(<RoundStatus G={G} ctx={ctx}/>)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '3')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByLabelText('Round status')).toHaveTextContent('2/3')
})
