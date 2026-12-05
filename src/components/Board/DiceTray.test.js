import React from 'react'
import { act, render, screen } from '@testing-library/react'
import DiceTray, { DICE_HANDOFF_MS } from './DiceTray'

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

test('reduced motion presents the recorded paired loss and leaves the unmatched die unmarked', () => {
    const model={attackerId:0,defenderId:2,attackerDice:[4,1],defenderDice:[5],attackerLoss:1,defenderLoss:0,rolling:false,classic:false}
    const {container}=render(<DiceTray model={model} reduced/>)
    expect(container.querySelector('[data-value="4"]')).toHaveAttribute('data-combat-outcome','loss')
    expect(container.querySelector('[data-value="5"]')).toHaveAttribute('data-combat-outcome','win')
    expect(container.querySelector('[data-value="1"]')).not.toHaveAttribute('data-combat-outcome')
})

test('rolling dice remain mounted through a same-snapshot gap and become the settled dice', () => {
    jest.useFakeTimers()
    const key={}
    const result={attackerId:0,defenderId:2,attackerDice:[4,1],defenderDice:[5],attackerLoss:1,defenderLoss:0,rolling:false,classic:false}
    const pending={...result,attackerDice:[null,null],defenderDice:[null],rolling:true}
    const {container,rerender,unmount}=render(<DiceTray model={pending} continuityKey={key}/>)
    act(()=>jest.advanceTimersByTime(1500))
    const stage=container.querySelector('.sk-table-dice'), die=stage.querySelector('[data-player="0"]')
    expect(die).toBeInTheDocument()
    rerender(<DiceTray model={null} continuityKey={key}/>)
    act(()=>jest.advanceTimersByTime(100))
    expect(container.querySelector('.sk-table-dice')).toBe(stage)
    expect(stage).toContainElement(die)
    rerender(<DiceTray model={result} continuityKey={{}} cueKey="combat:1"/>)
    expect(container.querySelector('.sk-table-dice')).toBe(stage)
    expect(stage).toContainElement(die)
    unmount(); jest.useRealTimers()
})
test('a gap expires and a replaced snapshot clears stale rolling dice immediately', () => {
    jest.useFakeTimers()
    const key={}, pending={attackerId:0,defenderId:1,attackerDice:[null],defenderDice:[null],rolling:true,classic:false}
    const {container,rerender,unmount}=render(<DiceTray model={pending} continuityKey={key}/>)
    rerender(<DiceTray model={null} continuityKey={key}/>)
    expect(container.querySelector('.sk-table-dice')).toBeInTheDocument()
    act(()=>jest.advanceTimersByTime(DICE_HANDOFF_MS))
    expect(container.querySelector('.sk-table-dice')).toBeNull()
    rerender(<DiceTray model={pending} continuityKey={key}/>)
    rerender(<DiceTray model={null} continuityKey={{}}/>)
    expect(container.querySelector('.sk-table-dice')).toBeNull()
    unmount(); jest.useRealTimers()
})
