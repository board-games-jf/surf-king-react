import { getDropInAdvantage as getRuleOdds } from '../../game/r1/r1DropInOdds'

// The three equal visual zones describe cumulative chance, not a change to combat rules.
export function getDropInTone(position) {
    if (position < 1 / 3) return 'unfavorable'
    if (position > 2 / 3) return 'favorable'
    return 'balanced'
}

export function getDropInAdvantage(attackerEnergy, defenderEnergy, count) {
    const odds = getRuleOdds(attackerEnergy, defenderEnergy, count)
    return odds && { ...odds, tone: getDropInTone(odds.position) }
}
