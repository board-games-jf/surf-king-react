import { sampleShoreHeight } from './coastalSurface'
import { sampleVictoryWaveFace, WAVE_RIDER_OFFSET } from './victoryWaveProfile'

// Deterministic studio-only choreography. Units: milliseconds and world units.
export const VICTORY_TIMING = Object.freeze({ wave: 2400, arrival: 2000, celebrate: 2600 })
export const VICTORY_REVEAL = 7000
export const VICTORY_DURATION = 8400
const clamp = value => Math.max(0, Math.min(1, value))
const mix = (a, b, t) => a + (b - a) * t
const smooth = t => { const v = clamp(t); return v * v * (3 - 2 * v) }
const ramp = (time, start, end) => smooth((time - start) / (end - start))
export function clampVictoryTime(value) {
  return Math.min(VICTORY_DURATION, Math.max(0, Number.isFinite(value) ? value : 0))
}
export function victoryStageAt(value) {
  const time = clampVictoryTime(value)
  if (time === 0) return 'ready'
  if (time < VICTORY_TIMING.wave) return 'wave'
  if (time < VICTORY_TIMING.wave + VICTORY_TIMING.arrival) return 'arrival'
  if (time < VICTORY_REVEAL) return 'celebrate'
  return 'result'
}
const CLIPS = Object.freeze({
  'victory-full': [0, VICTORY_DURATION],
  'victory-wave': [0, VICTORY_TIMING.wave],
  'victory-arrival': [VICTORY_TIMING.wave, VICTORY_TIMING.wave + VICTORY_TIMING.arrival],
  'victory-celebrate': [VICTORY_TIMING.wave + VICTORY_TIMING.arrival, VICTORY_REVEAL],
  'victory-result': [VICTORY_REVEAL, VICTORY_DURATION]
})
export function victoryClipRange(clip) { return CLIPS[clip] || CLIPS['victory-full'] }
export function advanceVictoryTime(time, delta, speed, range, loop) {
  const [start, end] = range
  const current = Math.max(start, Math.min(end, time))
  const next = current + Math.max(0, delta) * speed
  return loop && next >= end ? start + (next - start) % (end - start) : Math.min(end, next)
}

// Face the actual camera using the rig's anatomical forward, not its board axis.
export function victoryFacingHeading(boardHeading, anatomicalYaw, cameraYaw, turn) {
  const desired = cameraYaw - anatomicalYaw
  const difference = Math.atan2(Math.sin(desired - boardHeading), Math.cos(desired - boardHeading))
  return boardHeading + difference * turn
}

// A short foam wipe joins two intentionally separate shots rather than
// simulating walking or a board pickup with a sliding skeleton.
export const VICTORY_CUT = 4400
export function victoryTransitionOpacity(value, reduced = false) {
  if (reduced) return 0
  const time = clampVictoryTime(value)
  return ramp(time, 4080, VICTORY_CUT) * (1 - ramp(time, VICTORY_CUT + 50, 4770))
}

// Reveal samples the same timeline as the scene, including pause and seeking.
export function sampleVictoryReveal(value, reduced = false) {
  const time = clampVictoryTime(value)
  if (reduced) { const visible = Number(time >= VICTORY_REVEAL); return { backdrop: visible, emblem: visible, title: visible, name: visible } }
  return { backdrop: ramp(time,7000,7550), emblem: ramp(time,7090,7680), title: ramp(time,7280,7850), name: ramp(time,7450,8200) }
}

export function sampleVictoryMotion(value, reduced = false) {
  const time = clampVictoryTime(value)
  const t = time / 1000
  const hero = time >= VICTORY_CUT
  const approach = clamp(time / VICTORY_CUT)
  const travel = 1 - (1 - approach) ** 1.5
  const lateral = reduced ? 0 : .35 * Math.sin(approach * Math.PI * 2) * Math.sin(Math.PI * approach)
  const x = hero ? -1.2 : -1.2 + lateral
  const z = hero ? -10.95 : mix(-4.15, -9.45, travel)
  const ground = sampleShoreHeight(x, z)
  const bank = hero || reduced ? 0 : .16 * Math.sin(t * 2.7) * Math.sin(Math.PI * approach)
  const wave = hero || reduced ? 0 : ramp(time, 0, 400) * (1 - ramp(time, 2600, 3650))
  const spray = hero || reduced ? 0 : ramp(time, 0, 400) * (1 - ramp(time, 3450, 4250))
  const heroEase = ramp(time, 4770, 7000)
  const cameraTheta = hero ? mix(.48, .26, heroEase) : mix(-2.25, -2.45, approach)
  const waveCenterX = -1.2
  const waveCenterZ = z + WAVE_RIDER_OFFSET
  const face = sampleVictoryWaveFace(x - waveCenterX, z - waveCenterZ, wave)
  // One-arm victory salute; the other arm holds the board from the cut.
  const arm = hero ? ramp(time, 4900, 5650) : 0
  const settle = hero ? .08 * ramp(time, 5650, 6200) : 0
  return {
    time, hero: Number(hero), x, z, ground, y: hero ? ground - .072 : .13 + face.y, bank,
    pitch: hero ? 0 : -Math.atan(Math.min(.34, face.slope)),
    standing: Number(hero), dismount: Number(hero), carry: 0, turn: Number(hero),
    gesture: clamp(arm - settle), sway: reduced ? 0 : .025 * Math.sin(t * 2.1) * arm,
    wave, spray, waveCenterX, waveCenterZ,
    cameraRadius: hero ? mix(4.55, 4.95, heroEase) : mix(5.5, 4.6, approach),
    cameraTheta, cameraPhi: hero ? 1.46 : 1.36,
    cameraX: hero ? mix(0, .72, heroEase) : 0,
    cameraY: hero ? 1.02 : .80 + face.y,
    transition: victoryTransitionOpacity(time, reduced)
  }
}
