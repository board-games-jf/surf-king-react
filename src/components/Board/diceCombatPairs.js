// Presentation of the recorded, already ordered combat dice. Never roll or apply damage here.
export function getDicePairs(attackDice, defenseDice, resolved) {
    // Preserve the actual outcomes of older local history snapshots with free ties.
    const strictLosses = attackDice.filter((die, i) => defenseDice[i] != null && die < defenseDice[i]).length
    const tiesCostEnergy = !resolved || resolved.attackerLoss > strictLosses
    return Array.from({ length: Math.max(attackDice.length, defenseDice.length) }, (_, i) => {
        const attack = attackDice[i], defense = defenseDice[i]
        const tied = attack != null && defense != null && attack === defense
        const result = attack == null || defense == null ? 'unpaired' : tied && !tiesCostEnergy ? 'tie' : attack > defense ? 'win' : 'loss'
        const label = tied && tiesCostEnergy ? 'Tie — defender wins, Attacker −1' :
            { unpaired: 'Unpaired', tie: 'Tie', win: 'Defender −1', loss: 'Attacker −1' }[result]
        return {
            attack, defense, result, tied,
            label: (attack == null ? 'No attacker die' : 'Attacker ' + attack) + ', ' +
                (defense == null ? 'no defender die' : 'defender ' + defense) + ', ' + label,
        }
    })
}
