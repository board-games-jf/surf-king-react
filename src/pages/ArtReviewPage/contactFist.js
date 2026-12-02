// Creator-only contact approximation. All lengths and points are wrist-local.
// A bounded coordinate search operates on the same rest frames as the skin rig.
const add = (a, b) => a.map((x, i) => x + b[i])
const sub = (a, b) => a.map((x, i) => x - b[i])
const mul = (a, k) => a.map(x => x * k)
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)
const norm = a => Math.hypot(...a)
const unit = a => mul(a, 1 / (norm(a) || 1))
const distance = (a, b) => norm(sub(a, b))
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const lerp = (a, b, t) => add(a, mul(sub(b, a), t))
const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const transform = (basis, v) => v.reduce((sum, value, i) => add(sum, mul(basis[i], value)), [0, 0, 0])
const radians = value => value * Math.PI / 180

function eulerXYZ(v, angles) {
  const [x, y, z] = angles.map(radians)
  const [cx, cy, cz] = [x, y, z].map(Math.cos)
  const [sx, sy, sz] = [x, y, z].map(Math.sin)
  const a = cz * v[0] - sz * v[1], b = sz * v[0] + cz * v[1]
  const c = cy * a + sy * v[2], d = -sy * a + cy * v[2]
  return [c, cx * b - sx * d, sx * b + cx * d]
}

export function digitPositions(digit, angles) {
  let delta = identity
  const positions = [digit.centers[0]]
  for (let j = 0; j < 3; j++) {
    const basis = digit.axes[j]
    const previous = delta
    delta = identity.map(axis => transform(previous, transform(basis,
      eulerXYZ(basis.map(b => dot(b, axis)), angles[j]))))
    positions.push(add(positions[j], transform(delta, sub(digit.centers[j + 1], digit.centers[j]))))
  }
  return positions
}

function segmentDistance(point, a, b) {
  const v = sub(b, a)
  return distance(point, lerp(a, b, clamp(dot(sub(point, a), v) / (dot(v, v) || 1), 0, 1)))
}

export function buildContactGeometry(branches, points, normal, along, lateral) {
  const occupied = new Set(branches.flatMap(branch => branch.vertices.map(vertex => vertex.id)))
  const palm = points.filter((_, i) => !occupied.has(i))
  if (!palm.length) return null
  const across = unit(sub(lateral, mul(along, dot(lateral, along))))
  const center = lerp(branches[1].centers[0], branches[4].centers[0], .5)
  const digits = branches.map(branch => {
    const { centers, axes, name } = branch
    const length = centers.slice(1).reduce((sum, p, i) => sum + distance(p, centers[i]), 0)
    const radii = branch.vertices.filter(v => v.t > .55 && v.t < .93).map(v =>
      Math.min(...centers.slice(1).map((p, i) => segmentDistance(points[v.id], centers[i], p))))
      .sort((a, b) => a - b)
    const radius = clamp(radii[Math.floor(radii.length * .6)] || length * .07, length * .035, length * .14)
    // Aim at the proximal palm, with a small convergence toward its center.
    const base = centers[0]
    const convergence = clamp(dot(sub(center, base), across) * .12, -radius * .5, radius * .5)
    const desired = add(add(base, mul(along, -length * .28)), mul(across, convergence))
    const planarDistance = p => {
      const v = sub(p, desired)
      return norm(sub(v, mul(normal, dot(v, normal))))
    }
    const nearby = palm.map(p => ({ p, gap: planarDistance(p) })).sort((a, b) => a.gap - b.gap).slice(0, 24)
    const depths = nearby.map(({ p }) => dot(p, normal)).sort((a, b) => a - b)
    const surface = depths[Math.floor(depths.length * .8)]
    const target = add(desired, mul(normal, surface + radius * 1.15 - dot(desired, normal)))
    return { name, centers, axes, length, radius, target, surface }
  })
  if (digits.some(digit => !Number.isFinite(digit.length) || digit.length <= 0 ||
    !Number.isFinite(digit.surface) || !digit.target.every(Number.isFinite))) return null
  return { digits, normal, along, across }
}

function samples(positions) {
  return positions.slice(1).flatMap((p, i) => [lerp(positions[i], p, .5), p])
}

function collisionCost(positions, digit, geometry, others) {
  let cost = 0
  const base = digit.centers[0]
  for (const p of samples(positions)) {
    // The knuckle transition is not part of the flat palm contact region.
    if (dot(sub(p, base), geometry.along) < -digit.radius) {
      const overlap = digit.surface + digit.radius * .65 - dot(p, geometry.normal)
      if (overlap > 0) cost += (overlap / digit.length) ** 2 * 1.5
    }
    for (const other of others) {
      const gap = Math.min(...other.positions.slice(1).map((end, i) => segmentDistance(p, other.positions[i], end)))
      const overlap = (digit.radius + other.radius) * .82 - gap
      if (overlap > 0) cost += (overlap / digit.length) ** 2 * .7
    }
  }
  return cost
}

function search(digit, geometry, initial, target, bounds, others, seed = null, maxExtension = 1, shape = null) {
  // Keep the legacy pose as one candidate; never trade all contact accuracy
  // for a collision proxy. Values are expressed in the actual local frames.
  const reference = initial.flat()
  const score = angles => {
    const positions = digitPositions(digit, angles)
    const error = distance(positions[3], target) / digit.length
    const deviation = angles.flat().reduce((sum, v, i) =>
      sum + ((v - reference[i]) / 180) ** 2, 0)
    const extension = distance(positions[0], positions[3]) / digit.length
    const excess = Math.max(0, extension - maxExtension)
    const shapeCost = shape ? positions.slice(1).reduce((sum, point, j) =>
      sum + (1 - dot(unit(sub(point, positions[j])), shape[j])), 0) * .018 : 0
    return { positions, error, cost: error ** 2 + collisionCost(positions, digit, geometry, others) +
      deviation * .001 + excess ** 2 * 4 + shapeCost }
  }
  let angles = initial.map(row => row.slice())
  const before = score(angles)
  let best = before
  if (seed) {
    const candidate = score(seed)
    if (candidate.cost < best.cost && candidate.error <= before.error + .005) {
      angles = seed.map(row => row.slice())
      best = candidate
    }
  }
  // Coarse-to-fine bounded search; repeat to allow coupled joint adjustments.
  for (const step of [24, 12, 6, 3, 1]) {
    for (let pass = 0; pass < 3; pass++) {
      for (const [j, axis, lo, hi] of bounds) {
        const original = angles[j][axis]
        for (const direction of [-1, 1]) {
          const candidate = angles.map(row => row.slice())
          candidate[j][axis] = clamp(original + direction * step, lo, hi)
          if (candidate[j][axis] === angles[j][axis]) continue
          const result = score(candidate)
          if (result.cost < best.cost - 1e-10 && result.error <= before.error + .005) {
            angles = candidate
            best = result
          }
        }
      }
    }
  }
  return { angles, positions: best.positions, radius: digit.radius, before: before.error, after: best.error,
    proxyCost: collisionCost(best.positions, digit, geometry, others) }
}

const flexBounds = (j, lo, hi, sign) => [j, 0, sign > 0 ? lo : -hi, sign > 0 ? hi : -lo]

// Shape regularization keeps the whole folded chain palm-facing, rather
// than treating every pose with the same endpoint as equally plausible.
function foldDigit(digit, geometry, initial, sign, others) {
  const shape = [80, 155, 225].map(angle => add(mul(geometry.along, Math.cos(radians(angle))),
    mul(geometry.normal, Math.sin(radians(angle)))))
  const bounds = [flexBounds(0, 40, 105, sign), flexBounds(1, 50, 115, sign),
    flexBounds(2, 20, 95, sign), [0, 2, -18, 18]]
  const raw = digitAnglesForDirections(digit, shape)
  const seed = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (const [j, axis, lo, hi] of bounds) seed[j][axis] = clamp(raw[j][axis], lo, hi)
  return search(digit, geometry, initial, digit.target, bounds, others, seed, .8, shape)
}

export function solveContactFist(geometry, initial, side) {
  if (!geometry || geometry.digits?.length !== 5 || initial?.length !== 5) return null
  const sign = side === 'Left' ? 1 : -1
  const results = []
  for (let i = 1; i < 5; i++) {
    const digit = geometry.digits[i]
    results.push(foldDigit(digit, geometry, initial[i], sign, results))
  }
  const opposition = opposeThumb(geometry, initial[0], results, results[0], results[1])
  return summarizeGesture(geometry, [opposition, ...results.map((result, i) => ({
    ...result, mode: 'folded', target: geometry.digits[i + 1].target
  }))])
}

const EXTENDED_DIGITS = {
  open: { Thumb: [-.88, .48], Index: [-.22, .975], Middle: [-.035, .999],
    Ring: [.14, .99], Pinky: [.32, .948] },
  shaka: { Thumb: [-.97, .24], Pinky: [.83, .56] },
  thumbsUp: { Thumb: [-.12, .993] },
  victory: { Index: [-.45, .893], Middle: [.45, .893] }
}

// Align every rest segment to the requested hand-space direction, not merely
// its final endpoint. R_x R_z maps local +Y to the requested local unit vector.
// Keep axial twist at zero and compensate each subsequent joint for all
// upstream rotations. This also straightens digits already bent in the GLB.
export function digitAnglesForDirections(digit, directions) {
  let delta = identity
  const angles = []
  for (const [j, basis] of digit.axes.entries()) {
    const target = unit(directions[j])
    const parentTarget = delta.map(axis => dot(axis, target))
    const local = basis.map(axis => dot(axis, parentTarget))
    const x = Math.atan2(local[2], local[1]) * 180 / Math.PI
    const z = -Math.asin(clamp(local[0], -1, 1)) * 180 / Math.PI
    const offset = [x, 0, z]
    angles.push(offset)
    const previous = delta
    delta = identity.map(axis => transform(previous, transform(basis,
      eulerXYZ(basis.map(b => dot(b, axis)), offset))))
  }
  return angles
}

export function straightDigitAngles(digit, direction) {
  return digitAnglesForDirections(digit, [direction, direction, direction])
}

// Resolve thumb opposition against an attainable part of the curled hand.
// The former ring/pinky target was more than one thumb length away on all
// four real hands. Cap the reach, seed a curved chain, and optimize contact.
function opposeThumb(geometry, initial, others, near, next) {
  const thumb = geometry.digits[0]
  const cover = lerp(lerp(near.positions[1], near.positions[2], .35),
    lerp(next.positions[1], next.positions[2], .25), .18)
  const desired = add(cover, mul(geometry.normal, thumb.radius + near.radius * .85))
  const displacement = sub(desired, thumb.centers[0])
  const direction = unit(displacement)
  const target = add(thumb.centers[0], mul(direction, clamp(norm(displacement), thumb.length * .45, thumb.length * .76)))
  let bend = sub(geometry.normal, mul(direction, dot(geometry.normal, direction)))
  if (norm(bend) < .1) bend = sub(geometry.across, mul(direction, dot(geometry.across, direction)))
  bend = unit(bend)
  const directions = [50, 0, -50].map(angle => add(mul(direction, Math.cos(radians(angle))), mul(bend, Math.sin(radians(angle)))))
  const seed = digitAnglesForDirections(thumb, directions)
  const bounds = [[0, 0, -180, 180], [0, 1, -65, 65], [0, 2, -90, 90],
    [1, 0, -180, 180], [1, 2, -90, 90], [2, 0, -180, 180], [2, 2, -90, 90]]
  return { ...search(thumb, geometry, initial, target, bounds, others, seed, .82), mode: 'opposed', target }
}

const RELAXED_BENDS = {
  Thumb: [10, 25, 45], Index: [15, 43, 76], Middle: [20, 48, 82],
  Ring: [25, 53, 88], Pinky: [31, 59, 94]
}

function solveRelaxed(geometry, initial) {
  const results = []
  for (const [i, digit] of geometry.digits.entries()) {
    const [lateral, distal] = EXTENDED_DIGITS.open[digit.name]
    const axis = unit(add(mul(geometry.across, lateral * .65), mul(geometry.along, distal)))
    const directions = RELAXED_BENDS[digit.name].map(angle =>
      add(mul(axis, Math.cos(radians(angle))), mul(geometry.normal, Math.sin(radians(angle)))))
    const angles = digitAnglesForDirections(digit, directions)
    const positions = digitPositions(digit, angles)
    const target = digit.centers.slice(1).reduce((point, end, j) =>
      add(point, mul(directions[j], distance(end, digit.centers[j]))), digit.centers[0])
    results.push({ angles, positions, radius: digit.radius, target, mode: 'relaxed',
      before: distance(digitPositions(digit, initial[i])[3], target) / digit.length,
      after: distance(positions[3], target) / digit.length,
      proxyCost: collisionCost(positions, digit, geometry, results) })
  }
  return summarizeGesture(geometry, results)
}

function summarizeGesture(geometry, results) {
  return { angles: results.map(result => result.angles), diagnostics: results.map((result, i) => {
    const digit = geometry.digits[i]
    const displacement = sub(result.positions[3], result.positions[0])
    const segments = result.positions.slice(1).map((p, j) => unit(sub(p, result.positions[j])))
    return { digit: digit.name, mode: result.mode, before: result.before, after: result.after,
      proxyCost: result.proxyCost, extension: norm(displacement) / digit.length,
      target: result.target || result.positions[3], palmOffset: dot(displacement, geometry.normal) / digit.length,
      bend: Math.acos(clamp(dot(segments[0], segments[2]), -1, 1)) * 180 / Math.PI,
      direction: result.direction || null,
      alignment: result.direction ? dot(unit(displacement), result.direction) : null,
      segmentAlignment: result.direction ? Math.min(...segments.map(segment => dot(segment, result.direction))) : null }
  }) }
}

// The target direction is in the anatomical hand frame, not the imported
// bone's arbitrary Euler frame. Each straight digit keeps its own length.
export function solveContactGesture(geometry, initial, side, gesture) {
  if (!geometry?.across || geometry.digits?.length !== 5 || initial?.length !== 5) return null
  if (gesture === 'fist') return solveContactFist(geometry, initial, side)
  if (gesture === 'relaxed') return solveRelaxed(geometry, initial)
  const extensions = EXTENDED_DIGITS[gesture]
  if (!extensions) return null
  const sign = side === 'Left' ? 1 : -1
  const results = new Array(5)
  const neighbors = () => results.filter(Boolean)
  const extend = i => {
    const digit = geometry.digits[i]
    const [lateral, distal] = extensions[digit.name]
    const direction = unit(add(mul(geometry.across, lateral), mul(geometry.along, distal)))
    const target = add(digit.centers[0], mul(direction, digit.length))
    const angles = straightDigitAngles(digit, direction)
    const positions = digitPositions(digit, angles)
    const before = distance(digitPositions(digit, initial[i])[3], target) / digit.length
    const after = distance(positions[3], target) / digit.length
    results[i] = { angles, positions, radius: digit.radius, before, after,
      proxyCost: collisionCost(positions, digit, geometry, neighbors()),
      mode: 'extended', direction, target }
  }
  // Establish the characteristic silhouette first; then curl the other
  // digits toward the palm without occupying the extended digits' space.
  geometry.digits.forEach((digit, i) => { if (extensions[digit.name]) extend(i) })
  for (let i = 1; i < 5; i++) {
    if (results[i]) continue
    const digit = geometry.digits[i]
    results[i] = { ...foldDigit(digit, geometry, initial[i], sign, neighbors()), mode: 'folded', target: digit.target }
  }
  if (!results[0]) results[0] = opposeThumb(geometry, initial[0], neighbors(), results[3], results[4])
  return summarizeGesture(geometry, results)
}
