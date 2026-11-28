// Public victory presentation; never resolve or change the engine's winner.
export const VICTORY_NOTICE_MS = 2000
export function victoryReason(G) {
    return G.winnerReason === 'dominion' ? 'dominion' : 'beach'
}
export function collectVictoryCue(previous, current, resolveWinner) {
    if (!previous || !current || previous.ruleset !== current.ruleset || resolveWinner(previous) != null) return null
    const playerId = resolveWinner(current)
    if (playerId == null || !current.players?.[playerId]) return null
    return { key: 'victory:' + playerId, kind: 'victory', playerId: Number(playerId),
        reason: victoryReason(current), durationMs: VICTORY_NOTICE_MS }
}
export function isVictoryPending(playback, winnerPlayerId) {
    return winnerPlayerId != null && playback.queue.some(cue =>
        cue.kind === 'victory' && String(cue.playerId) === String(winnerPlayerId))
}
export function projectVictory(snapshot, playback) {
    const winner = snapshot.winnerPlayerId
    const waiting = isVictoryPending(playback, winner) && playback.queue[0]?.kind !== 'victory'
    return waiting ? { ...snapshot, winnerPlayerId: undefined } : snapshot
}
