import { createCatalogSnapshot } from './catalogState'
import { normalizeLocalPlayerId } from '../../map/views/Board3D/localSurferProfiles'

export const VICTORY_STAGES = Object.freeze(['ready', 'wave', 'arrival', 'celebrate', 'result'])
export { VICTORY_TIMING, VICTORY_DURATION, VICTORY_REVEAL, victoryStageAt, victoryClipRange, advanceVictoryTime } from '../../map/views/Board3D/victoryMotion'

// A single isolated actor; no game moves, match RNG or stored profile mutations.
export function createVictorySnapshot(playerId, stage) {
  const id = normalizeLocalPlayerId(playerId) ?? '0'
  const safeStage = VICTORY_STAGES.includes(stage) ? stage : 'ready'
  const finished = safeStage === 'celebrate' || safeStage === 'result'
  const cellId = safeStage === 'ready' || safeStage === 'wave' ? 43 : 50
  return {
    ...createCatalogSnapshot({ obstacles: {}, surfers: { [id]: cellId } }),
    studioPhase: safeStage,
    winnerPlayerId: finished ? id : null
  }
}

export function nextVictoryStage(stage, reducedMotion = false) {
  if (stage === 'result') return 'result'
  if (reducedMotion) return 'result'
  const index = VICTORY_STAGES.indexOf(stage)
  return VICTORY_STAGES[index + 1] || 'ready'
}

export function victoryWinnerName(name, playerId) {
  return String(name ?? '').trim().slice(0, 40) || 'Player ' + (Number(normalizeLocalPlayerId(playerId) ?? '0') + 1)
}
