import { cueElapsedMs } from '../../../game/cueTime'
import { FALL_MS, REMOUNT_MS } from '../../../game/combatPresentation'
import { TERRAIN_MOVE_MS, CYCLONE_TRAVEL_MS } from '../../../game/terrainPresentation'
// Presentation-only interpolation. Authoritative snapshots always win.
export const FALL_SECONDS = FALL_MS / 1000
export const REMOUNT_SECONDS = REMOUNT_MS / 1000
export const MOVE_SECONDS = TERRAIN_MOVE_MS / 1000

export const clamp01 = value => Math.min(1, Math.max(0, value))
export const ease = value => {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

export function createFallMotion(fallen = false) {
  const value = fallen ? 1 : 0
  return { value, from: value, to: value, elapsed: 0, duration: 0, remount: false }
}

export function targetFallMotion(motion, fallen, immediate = false) {
  const to = fallen ? 1 : 0
  if (immediate) return createFallMotion(fallen)
  if (to === motion.to) return motion
  // Full water recovery follows its own path. Retarget an interrupted
  // remount along that same path instead of jumping to a different pose.
  const remount = motion.value > 0 && (motion.remount || (!fallen && motion.value === 1))
  return { value: motion.value, from: motion.value, to, elapsed: 0, remount,
    duration: (fallen ? FALL_SECONDS : REMOUNT_SECONDS) * Math.abs(to - motion.value) }
}

export function stepFallMotion(motion, dt, reducedMotion = false) {
  if (reducedMotion) return motion.value === motion.to ? motion : createFallMotion(motion.to === 1)
  if (!motion.duration || motion.elapsed >= motion.duration) return motion
  const elapsed = Math.min(motion.duration, motion.elapsed + Math.max(0, dt))
  const value = motion.from + (motion.to - motion.from) * ease(elapsed / motion.duration)
  return { ...motion, elapsed, value, remount: motion.remount && elapsed < motion.duration }
}

// Keep an existing island position when another surfer enters or leaves.
export function chooseIslandSlot(previous, occupied) {
  if (Number.isFinite(previous)) return previous
  return [0, .68, -.68].find(slot => !occupied.some(value => Math.abs(value - slot) < .01)) ?? 0
}

// On sand the board settles first; recovery reverses the same path without jumps.
export function sampleIslandFall(fall) {
  const f = clamp01(fall)
  return { sitting: ease((f - .5) / .5), board: ease(f / .5) }
}

export function sampleRiderMotion(fall, travel = 0, time = 0, reducedMotion = false, bank = 0) {
  const f = clamp01(fall)
  const riding = 1 - f
  const moving = reducedMotion ? 0 : Math.sin(Math.PI * clamp01(travel))
  const wobble = Math.sin(Math.PI * f)
  // Preserve the initial stumble. Only the last phase enters the water.
  const immersion = ease((f - .58) / .42)
  const boardRise = ease((f - .62) / .38)
  const carve = reducedMotion ? 0 : Math.max(-1, Math.min(1,
    bank / .19 + Math.sin(time * 1.6) * .16))
  return {
    fall: f, lean: -.24 * f + .36 * wobble,
    immersion, boardRise,
    side: 0, sink: 0,
    boardRoll: reducedMotion ? 0 : (Math.sin(3 * Math.PI * f) * wobble * .13 + f * .025) * (1 - boardRise),
    floatBob: reducedMotion ? 0 : Math.sin(time * 2.2) * .018 * immersion,
    travelBank: carve * riding,
    travelLift: moving * .035 * riding
  }
}

export function shortestHeading(from, to) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

// Carving is a visual offset, never an alteration of the destination cell.
// Travel follows an S curve with zero offset and zero lateral velocity at
// either endpoint. Idle carving is blended out at mid-travel and back in.
export function sampleCarve(travel = 1, time = 0, distance = 0, fall = 0, reducedMotion = false) {
  const t = clamp01(travel)
  const progress = ease(t)
  const riding = 1 - clamp01(fall)
  if (reducedMotion) return { progress: 1, idle: 0, idleForward: 0, travel: 0, yaw: 0, bank: 0, lift: 0 }
  const envelope = Math.sin(Math.PI * progress) ** 2
  const phase = time * 2.1
  const idleWave = Math.sin(phase)
  const travelWave = Math.sin(2 * Math.PI * progress)
  const amplitude = Math.min(.26, Math.max(0, distance) * .12)
  const idle = idleWave * .075 * (1 - envelope) * riding
  const lateral = travelWave * envelope * amplitude * riding
  const slope = amplitude * Math.PI * (2 * Math.cos(2 * Math.PI * progress) * envelope + travelWave ** 2)
  const tangentYaw = distance > 1e-6 ? Math.max(-.22, Math.min(.22, -Math.atan2(slope, distance))) : 0
  const yaw = (Math.cos(phase) * (1 - envelope) * .105 + tangentYaw) * riding
  return { progress, idle, idleForward: Math.sin(phase * 2) * .032 * (1 - envelope) * riding,
    travel: lateral, yaw,
    bank: -yaw * .81, lift: envelope * .025 * riding }
}

// Separate self-rescue choreography, from floating (0) to riding (1).
// Flatten and stabilize the board first, then pull up and bring the feet under
// the body. Contact fades out as the athlete rises from the crouch.
export function sampleRemount(progress, time = 0, reducedMotion = false) {
  const t = reducedMotion ? 1 : clamp01(progress)
  const ramp = (start, end) => ease((t - start) / (end - start))
  const immersion = 1 - ramp(.31, .73)
  const boardRise = 1 - ramp(0, .30)
  return {
    fall: 1 - t, remount: t, immersion, boardRise,
    riderAside: 1 - ramp(.36, .74),
    railApproach: ramp(.04, .26),
    faceBoard: ramp(.01, .24) * (1 - ramp(.69, .96)),
    boardAside: 1 - ramp(.06, .42),
    handContact: ramp(.16, .30) * (1 - ramp(.69, .87)),
    floatBob: reducedMotion ? 0 : Math.sin(time * 2.2) * .018 * immersion,
    boardRoll: .085 * Math.sin(Math.PI * ramp(.23, .70)),
    travelBank: 0, travelLift: 0, lean: 0, side: 0, sink: 0
  }
}

// Presentation-only route: approach the real obstacle, orbit upward, then fly to the
// authoritative landing position (including the existing shared-cell offset).
export const CYCLONE_SECONDS = CYCLONE_TRAVEL_MS / 1000
export function cycloneTravelMatches(event, seenId, hasSnapshot, playerId, previousCell, nextCell, activeCell) {
  return !!event && hasSnapshot && Number.isInteger(event.id) && event.id > (seenId ?? 0) &&
    String(event.playerId) === String(playerId) && event.from === previousCell &&
    event.to === nextCell && event.from !== event.to && event.via !== event.to &&
    [event.from, event.via, event.to].every(id => Number.isInteger(id) && id >= 0 && id < 53 && activeCell(id))
}

export function sampleCycloneTravel(progress, from, via, to, heading, boardYaw = 0, reducedMotion = false) {
  const t = reducedMotion ? 1 : clamp01(progress)
  const approach = .25, release = .70, height = 1.65
  const inHeading = shortestHeading(heading, Math.atan2(from.z - via.z, via.x - from.x) - boardYaw)
  const outHeading = shortestHeading(inHeading, Math.atan2(via.z - to.z, to.x - via.x) - boardYaw)
  const mix = (a,b,k) => a + (b-a)*k
  if (t < approach) {
    const k = ease(t / approach)
    return { x: mix(from.x,via.x,k), z: mix(from.z,via.z,k), lift: 0,
      heading: mix(heading,inHeading,k), bank: 0 }
  }
  if (t < release) {
    const k = (t - approach) / (release - approach)
    const angle = Math.atan2(from.z - via.z, from.x - via.x) + Math.PI * 4 * ease(k)
    const radius = .48 * Math.sin(Math.PI * k)
    return { x: via.x + radius * Math.cos(angle), z: via.z + radius * Math.sin(angle),
      lift: height * ease(k), heading: inHeading - Math.PI * 4 * ease(k),
      bank: .35 * Math.sin(Math.PI * k) }
  }
  const k = ease((t-release)/(1-release))
  return { x: mix(via.x,to.x,k), z: mix(via.z,to.z,k),
    lift: height * (1-k) + .22 * Math.sin(Math.PI*k), heading: mix(inHeading,outHeading,k) - Math.PI*4,
    bank: -.24 * Math.sin(Math.PI*k) }
}

// A session-owned elapsed time, not a renderer frame counter. Resuming a view
// samples the current point instead of replaying from its first frame.
export function sharedTravelProgress(motion, now, reduced = false) {
  if (reduced) return 1
  if (!motion || motion.startedAt == null) return 0
  return clamp01((cueElapsedMs(motion.startedAt, now) - (motion.delayMs || 0)) / motion.durationMs)
}

// 2D and 3D use these exact planar coordinates for an ordinary glide.
// The renderer may add its own idle sway, slot offset, height or rig pose.
export function sampleGlideTravel(progress, from, to, reduced = false, style = null, radius = 1.32501886779) {
  const dx = to.x - from.x, dz = to.z - from.z
  const heading = Math.atan2(-dz, dx)
  if (reduced || progress >= 1) return { x: to.x, z: to.z, lift: 0, heading, bank: 0 }
  const distance = Math.hypot(dx, dz)
  const carve = sampleCarve(progress, 0, distance, 0, reduced)
  const lateral = style === 'swap' ? radius * .6 * Math.sin(Math.PI * carve.progress) ** 2 : carve.travel
  return { x: from.x + dx * carve.progress - (distance ? dz / distance * lateral : 0),
    z: from.z + dz * carve.progress + (distance ? dx / distance * lateral : 0),
    lift: style === 'jump' ? 1.25 * Math.sin(Math.PI * clamp01(progress)) ** 1.2 + carve.lift : carve.lift,
    heading, bank: carve.bank }
}

// Absolute sampling of the existing fall/remount easing. The source and
// destination pose are part of the public stage, never read from a new scene.
export function sampleLifecycleMotion(motion, now, reduced = false) {
  const falling = motion.kind === 'fall'
  const initial = createFallMotion(!falling)
  const target = targetFallMotion(initial, falling)
  return stepFallMotion(target, cueElapsedMs(motion.startedAt, now) / 1000, reduced)
}
