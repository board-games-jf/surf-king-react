import React from 'react'
import { render, screen } from '@testing-library/react'
import DiceComparison from './DiceComparison'
import { getDicePairs, dieOutcome } from './diceCombatPairs'

test.each([
    [[4],[2],{attackerLoss:0,defenderLoss:1},['win']],
    [[6,1],[4],{attackerLoss:0,defenderLoss:1},['win','unpaired']],
    [[4],[5,1],{attackerLoss:1,defenderLoss:0},['loss','unpaired']],
    [[6,2],[5,3],{attackerLoss:1,defenderLoss:1},['win','loss']],
    [[6,5],[4,2],{attackerLoss:0,defenderLoss:2},['win','win']],
    [[5,3],[5,3],{attackerLoss:2,defenderLoss:0},['loss','loss']],
    [[5,3],[5,3],{attackerLoss:0,defenderLoss:0},['tie','tie']],
    [[5,3],[5,3],{attackerLoss:1,defenderLoss:0},['unknown','unknown']],
    [[5,0],[4,0],{attackerLoss:1,defenderLoss:1},['win','loss']],
    [[5,3],[5,2],null,['unknown','unknown']],
    [[6,2],[5,3],{attackerLoss:0,defenderLoss:2},['unknown','unknown']],
])('recorded dice %j / %j with losses %j preserve pair outcomes', (attack,defense,loss,expected) => {
    expect(getDicePairs(attack,defense,loss).map(p=>p.result)).toEqual(expected)
})
test('mixed result uses identical outcome marks for the player on either side', () => {
    const {container}=render(<DiceComparison attackDice={[6,2]} defenseDice={[5,3]}
        result={{attackerLoss:1,defenderLoss:1}} attackerId={0} defenderId={2}/>)
    for(const role of ['attacker','defender']) {
        const side=container.querySelector('[data-role="'+role+'"]')
        expect(side.querySelectorAll('.sk-dice-mark[data-outcome="win"]')).toHaveLength(1)
        expect(side.querySelectorAll('.sk-dice-mark[data-outcome="loss"]')).toHaveLength(1)
    }
    expect(screen.getByRole('img',{name:'Attacker 6, defender 5, Defender −1'})).toBeInTheDocument()
    expect(screen.getByRole('img',{name:'Attacker 2, defender 3, Attacker −1'})).toBeInTheDocument()
})
test('zero is not a missing die, unmatched and unknown faces are not marked as losses', () => {
    const {container,rerender}=render(<DiceComparison attackDice={[5,0]} defenseDice={[4]} result={{attackerLoss:0,defenderLoss:1}}/>)
    expect(container.querySelector('.r1-die[data-value="0"]')).toHaveAttribute('data-outcome','unpaired')
    expect(container.querySelector('.r1-die[data-value="0"]')).toHaveTextContent('0')
    expect(container.querySelectorAll('.r1-die[data-empty="true"]')).toHaveLength(1)
    rerender(<DiceComparison attackDice={[5,0]} defenseDice={[4,0]}/>)
    expect(container.querySelectorAll('.sk-dice-mark')).toHaveLength(0)
    expect(container.querySelectorAll('.r1-die[data-outcome="unknown"]')).toHaveLength(4)
    expect(dieOutcome({result:'loss'},false)).toBe('win')
})

test('one surface retains accessible pair descriptions without visible comparison operators', () => {
    const {container}=render(<DiceComparison attackDice={[4,1]} defenseDice={[1]}
        result={{attackerLoss:0,defenderLoss:1}} attackerId={0} defenderId={2}/>)
    expect(container.querySelectorAll('.sk-dice-column')).toHaveLength(2)
    expect(container.querySelector('.sk-dice-operator')).toBeNull()
    expect(container.querySelectorAll('[data-dice-pair]')).toHaveLength(2)
    expect(screen.getByRole('img',{name:'Attacker 4, defender 1, Defender −1'})).toBeInTheDocument()
    expect(container.querySelector('.sk-dice-descriptions [data-result="unpaired"]')).toHaveAttribute('aria-label')
    expect(container.querySelector('.r1-die[data-value="1"][data-outcome="unpaired"]')).not.toHaveAttribute('data-lost','true')
})
