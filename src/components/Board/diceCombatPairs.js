// Presentation only: inputs are the engine's recorded descending rolls.
export function getDicePairs(attackDice, defenseDice, resolved) {
    const matched = attackDice.slice(0, defenseDice.length)
    const strictLosses = matched.filter((die, i) => die < defenseDice[i]).length
    const strictWins = matched.filter((die, i) => die > defenseDice[i]).length
    const ties = matched.length - strictLosses - strictWins
    const tieLosses = resolved?.attackerLoss - strictLosses
    // Older records may omit losses, or use free ties. Do not invent outcomes
    // when the totals do not establish which individual dice caused damage.
    const known = Number.isInteger(resolved?.attackerLoss) && Number.isInteger(resolved?.defenderLoss) &&
        resolved.defenderLoss === strictWins && tieLosses >= 0 && tieLosses <= ties
    return Array.from({ length: Math.max(attackDice.length, defenseDice.length) }, (_, i) => {
        const attack = attackDice[i], defense = defenseDice[i]
        const paired = attack != null && defense != null
        const tied = paired && attack === defense
        const result = !paired ? 'unpaired' : !known ? 'unknown' :
            tied ? (tieLosses === 0 ? 'tie' : tieLosses === ties ? 'loss' : 'unknown') :
                attack > defense ? 'win' : 'loss'
        return { attack, defense, result, tied }
    })
}

export function dieOutcome(pair, attacker) {
    if (pair.result === 'win') return attacker ? 'win' : 'loss'
    if (pair.result === 'loss') return attacker ? 'loss' : 'win'
    return pair.result
}
