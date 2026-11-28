import { sampleShoreHeight } from './coastalSurface'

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

// Absolute choreography: ride, slow on the wet ramp, step off to the sand,
// collect the board, turn toward the lens, then lift the free arm.
export function sampleVictoryMotion(value, reduced = false) {
  const time = clampVictoryTime(value)
  const t = time / 1000
  const approach = clamp(time / 4400)
  const travel = 1 - (1 - approach) ** 1.55
  const lateral = reduced ? 0 : .38 * Math.sin(approach * Math.PI * 2.2) * Math.sin(Math.PI * approach)
  const x = -1.45 + lateral
  const z = mix(-4.15, -11.15, travel)
  const standing = ramp(time, 3450, 4550)
  const dismount = ramp(time, 3630, 4550)
  const carry = ramp(time, 4450, 5250)
  const turn = ramp(time, 4750, 5650)
  const arm = ramp(time, 5650, 6350)
  const pulse = reduced ? 0 : .075 * Math.sin((t - 6.35) * 4.4) * ramp(time, 6350, 6750)
  const bank = reduced ? 0 : .17 * Math.sin(t * 2.5) * Math.sin(Math.PI * approach) * (1 - standing)
  const water = (1 - ramp(time, 2350, 3150)) * ramp(time, 0, 450)
  const spray = (1 - ramp(time, 2850, 3600)) * ramp(time, 0, 450)
  const cameraSweep = ramp(time, 3150, 5650)
  const framing = ramp(time, 5650, 7000)
  const cameraTheta = mix(-1.40, .13, cameraSweep)
  // Move the curl behind the rider in the camera's horizontal plane.
  const waveX = -Math.sin(cameraTheta) * 2.75
  const waveZ = -Math.cos(cameraTheta) * 2.75
  const ground = sampleShoreHeight(x, z)
  // Soles are .12 local units above the posed athlete origin at .60 scale.
  const y = Math.max(.13, ground + .08 * (1 - dismount) - .12 * .60 * dismount)
  return {
    time, x, z, y, ground, bank, standing, dismount, carry, turn,
    gesture: clamp(arm + pulse), sway: reduced ? 0 : .028 * Math.sin(t * 2.3) * arm,
    wave: reduced ? 0 : water, spray: reduced ? 0 : spray * (1 - standing),
    waveX, waveZ, waveYaw: cameraTheta,
    cameraRadius: mix(6.1, 5.5, cameraSweep) + .65 * framing,
    cameraTheta, cameraPhi: mix(1.34, 1.40, cameraSweep),
    cameraX: mix(0, .48, framing), cameraY: mix(.74, 1.05, cameraSweep)
  }
}
