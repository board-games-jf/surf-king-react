import { VICTORY_DURATION } from '../map/views/Board3D/victoryMotion'

// Public victory presentation; never resolve or change the engine's winner.
export const VICTORY_NOTICE_MS = 2000
export function victoryReason(G) {
    return G.winnerReason === 'dominion' ? 'dominion' : 'beach'
}
export function collectVictoryCue(previous, current, resolveWinner) {
    if (!previous || !current || previous.ruleset !== current.ruleset || resolveWinner(previous) != null) return null
    const playerId = resolveWinner(current)
    if (playerId == null || !current.players?.[playerId]) return null
    const reason = victoryReason(current)
    return { key: 'victory:' + playerId, kind: 'victory', playerId: Number(playerId),
        reason, durationMs: reason === 'beach' ? VICTORY_DURATION : VICTORY_NOTICE_MS }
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

// One absolute clock owned by the session. Renderers may sample or remount it,
// but cannot restart the cinematic. Reduced motion uses the short result hold.
export function victoryCueDuration(cue, reduced = false) {
    return cue?.kind === 'victory' && reduced ? VICTORY_NOTICE_MS : cue?.durationMs
}
export function victoryCueTime(startedAt, now, reduced = false) {
    if (reduced) return VICTORY_DURATION
    return startedAt == null ? 0 : Math.max(0, Math.min(VICTORY_DURATION, now - startedAt))
}

// The completed result is session UI, not an unbounded queue stage. A history
// preview never owns live rematch actions; fast playback can settle immediately.
export function localVictoryResult(G, playback, resolveWinner, historical = false) {
    if (!G || historical) return null
    const playerId = resolveWinner(G)
    if (playerId == null || !G.players?.[playerId]) return null
    const head = playback.queue[0]
    if (head && (head.kind !== 'victory' || String(head.playerId) !== String(playerId))) return null
    return { cue: head || { key: 'victory:' + playerId, kind: 'victory', playerId: Number(playerId), reason: victoryReason(G) },
        settled: !head, startedAt: head ? playback.cueStartedAt : null }
}
