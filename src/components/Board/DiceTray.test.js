import React from 'react'
import { render, screen } from '@testing-library/react'
import DiceTray from './DiceTray'

test.each([false, true])('tabletop dice identify the actual combat roles (Classic: %s)', classic => {
    const model = { attackerId: 2, defenderId: 0, attackerDice: [classic ? 0 : 1], defenderDice: [5], rolling: false, classic }
    const { rerender } = render(<DiceTray model={model} reduced/>)
    expect(screen.getByText('Player 3 · Attacker')).toBeInTheDocument()
    expect(screen.getByText('Player 1 · Defender')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveAccessibleName('Settled dice: Attacker, Player 3: ' + model.attackerDice[0] + '; Defender, Player 1: 5')
    rerender(<DiceTray model={{ ...model, rolling: true, attackerDice: [null], defenderDice: [null] }} reduced/>)
    expect(screen.getByText('Player 3 · Attacker')).toBeInTheDocument()
    expect(screen.getByText('Player 1 · Defender')).toBeInTheDocument()
})
