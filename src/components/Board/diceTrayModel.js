import { DROP_IN_MAX_DICE, r1MaxAttackDice } from '../../game/r1/SurfKingR1'

// Visual metadata only. Never roll, resolve a duel, or issue a move here.
export function pendingDiceTray(G, ctx, args) {
    if (!Array.isArray(args)) return null
    const [cell, requested, target] = args
    const attackerId = Number(ctx.currentPlayer)
    const isR1 = G.ruleset === 'R1'
    const defenderId = isR1 ? (target ?? Object.values(G.players).find(p => p.position !== attackerId && p.cellPosition === cell)?.position)
        : G.cells[cell]?.player?.position
    const attacker = G.players[attackerId], defender = G.players[defenderId]
    if (!attacker || !defender || attackerId === defenderId) return null
    const max = isR1 ? r1MaxAttackDice(attacker.energy) : attacker.energy
    const attackCount = isR1 ? (requested ?? max) : max
    const defenseCount = isR1 ? Math.min(DROP_IN_MAX_DICE, defender.energy) : defender.energy
    if (![attackCount, defenseCount].every(n => Number.isInteger(n) && n >= 1 && n <= 4) || attackCount > max) return null
    return { attackerId, defenderId, attackerDice: Array(attackCount).fill(null), defenderDice: Array(defenseCount).fill(null), rolling: true, classic: !isR1 }
}

export function resolvedDiceTray(cue, classic) {
    if (cue?.kind !== 'combat') return null
    return { attackerId: cue.attackerId, defenderId: cue.defenderId,
        attackerDice: cue.attackerDice, defenderDice: cue.defenderDice, rolling: false, classic,
        ...(Number.isInteger(cue.attackerLoss) && Number.isInteger(cue.defenderLoss) ?
            { attackerLoss: cue.attackerLoss, defenderLoss: cue.defenderLoss } : {}) }
}

// The fixed six faces have opposite pairs 1/6, 2/5 and 3/4.
// Classic's existing 0..5 values use the same physical faces, shifted by one.
const faceTurns = ['rotateY(0deg)', 'rotateX(-90deg)', 'rotateY(-90deg)', 'rotateY(90deg)', 'rotateX(90deg)', 'rotateY(180deg)']
export function diceFaceTurn(value, classic) {
    return faceTurns[classic ? value : value - 1] || faceTurns[0]
}
