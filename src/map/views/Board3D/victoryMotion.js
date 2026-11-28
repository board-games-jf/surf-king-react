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

// A continuous approach with a smooth stop at the waterline, then an upright
// transition, arm gesture and light torso motion. No physics or foot-contact solver.
export function sampleVictoryMotion(value, reduced = false) {
  const time = clampVictoryTime(value)
  const t = time / 1000
  const approach = clamp(time / 4400)
  const travel = 1 - (1 - approach) ** 2.2
  const lateral = reduced ? 0 : .43 * Math.sin(approach * Math.PI * 2.2) * Math.sin(Math.PI * approach)
  const standing = ramp(time, 3550, 4930)
  const arm = ramp(time, 4680, 5650)
  const pulse = reduced ? 0 : .12 * Math.sin((t - 5.65) * 4.4) * ramp(time, 5650, 6050)
  const bank = reduced ? 0 : .17 * Math.sin(t * 2.5) * Math.sin(Math.PI * approach) * (1 - standing)
  const water = (1 - ramp(time, 3200, 4330)) * ramp(time, 0, 450)
  const cameraSweep = ramp(time, 0, 5200)
  const framing = ramp(time, 4300, 7000)
  return {
    time, x: -1.987528302 + lateral, z: mix(-4.15, -10.65, travel),
    y: mix(.13, .53, ramp(time, 3650, 4400)),
    bank, standing, gesture: clamp(arm + pulse), sway: reduced ? 0 : .038 * Math.sin(t * 2.3) * standing,
    wave: reduced ? 0 : water, spray: reduced ? 0 : water * (1 - standing),
    cameraRadius: mix(6.9, 5.15, cameraSweep) + .7 * framing,
    cameraTheta: mix(-.40, .08, cameraSweep),
    cameraPhi: mix(1.14, 1.33, cameraSweep),
    cameraX: mix(0, .95, framing), cameraY: mix(.78, 1.04, cameraSweep)
  }
}
