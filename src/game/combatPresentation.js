// Public combat results and lifecycle cues. No rules or gameplay randomness here.
export const COMBAT_RESULT_MS = 1800
export const FALL_MS = 1080
export const REMOUNT_MS = 2200

export function isPublicFallen(player, turn) {
    return Number.isInteger(player?.fellOffTheBoard) && player.fellOffTheBoard >= 0 && player.fellOffTheBoard <= turn
}

// Snapshot before any combat damage or forced terrain displacement.
export function captureCombat(attacker, defender) {
    return { attackerId: attacker.position, defenderId: defender.position,
        attackerEnergy: attacker.energy, defenderEnergy: defender.energy }
}

// Called after both damage calculations, before any subsequent terrain/swap/turn.
export function resolvedCombat(G, before) {
    return {
        id: (G.combatVisualEvent?.id || 0) + 1,
        attackerId: before.attackerId, defenderId: before.defenderId,
        attackerLoss: Math.max(0, before.attackerEnergy - G.players[before.attackerId].energy),
        defenderLoss: Math.max(0, before.defenderEnergy - G.players[before.defenderId].energy),
        attackerDice: [...G.atkDices], defenderDice: [...G.defDices],
    }
}

export function collectCombatCue(previous, current) {
    if (!previous || !current || previous.ruleset !== current.ruleset) return null
    const e = current.combatVisualEvent
    if (!e || !Number.isInteger(e.id) || e.id <= (previous.combatVisualEvent?.id ?? 0) ||
        e.attackerId === e.defenderId || ![e.attackerId, e.defenderId].every(id => Number.isInteger(id) && current.players?.[id]) ||
        ![e.attackerLoss, e.defenderLoss].every(n => Number.isInteger(n) && n >= 0)) return null
    const dice = values => Array.isArray(values) ? values.filter(n => Number.isInteger(n) && n >= 0 && n <= 6).slice(0, 4) : []
    return { key: 'combat:' + e.id, kind: 'combat', id: e.id,
        attackerId: e.attackerId, defenderId: e.defenderId,
        attackerLoss: e.attackerLoss, defenderLoss: e.defenderLoss,
        attackerDice: dice(e.attackerDice), defenderDice: dice(e.defenderDice), durationMs: COMBAT_RESULT_MS }
}

// Compare authoritative fallen markers, never infer a fall from a zero energy display.
// All riders transitioning in the same direction share one stage.
export function collectLifecycleCues(previous, current, sequence = 0) {
    if (!previous || !current || previous.ruleset !== current.ruleset) return []
    const falls = [], recoveries = []
    for (const [id, player] of Object.entries(current.players || {})) {
        const prior = previous.players?.[id]
        if (!prior || !Number.isInteger(Number(id))) continue
        const before = isPublicFallen(prior, previous.turn), after = isPublicFallen(player, current.turn)
        if (before === after) continue
        const rider = { playerId: Number(id), amount: Math.max(0, (player.energy ?? 0) - (prior.energy ?? 0)) }
        ;(after ? falls : recoveries).push(rider)
    }
    return [
        ...(falls.length ? [{ key: 'life:' + sequence + ':fall', kind: 'fall', riders: falls, durationMs: FALL_MS }] : []),
        ...(recoveries.length ? [{ key: 'life:' + sequence + ':recover', kind: 'recover', riders: recoveries, durationMs: REMOUNT_MS }] : []),
    ]
}
