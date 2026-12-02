// Geometry-only candidate: find five persistent distal surface branches.
// All coordinates and distances are in the original hand's bind-local space.
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

class MinHeap {
  items = []
  push(item) {
    const a = this.items
    let i = a.length
    a.push(item)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p][0] <= item[0]) break
      a[i] = a[p]
      i = p
    }
    a[i] = item
  }
  pop() {
    const a = this.items
    const first = a[0], last = a.pop()
    if (a.length) {
      let i = 0
      while (i * 2 + 1 < a.length) {
        let child = i * 2 + 1
        if (child + 1 < a.length && a[child + 1][0] < a[child][0]) child++
        if (last[0] <= a[child][0]) break
        a[i] = a[child]
        i = child
      }
      a[i] = last
    }
    return first
  }
}

function wristDistances(points, neighbors, seedRadius) {
  const d = new Float64Array(points.length).fill(Infinity)
  const queue = new MinHeap()
  points.forEach((p, i) => {
    if (Math.hypot(...p) <= seedRadius) { d[i] = 0; queue.push([0, i]) }
  })
  while (queue.items.length) {
    const [cost, i] = queue.pop()
    if (cost !== d[i]) continue
    for (const j of neighbors[i]) {
      const next = cost + distance(points[i], points[j])
      if (next >= d[j]) continue
      d[j] = next
      queue.push([next, j])
    }
  }
  return d
}

// Sweep superlevel components. A peak dies when it joins an older component.
function sweep(order, neighbors, d, onMerge) {
  const parent = new Int32Array(d.length).fill(-1)
  const peak = new Int32Array(d.length)
  const find = i => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (const i of order) {
    parent[i] = i
    peak[i] = i
    for (const j of neighbors[i]) {
      if (parent[j] < 0) continue
      let a = find(i), b = find(j)
      if (a === b) continue
      if (d[peak[b]] > d[peak[a]] || (d[peak[b]] === d[peak[a]] && peak[b] < peak[a])) [a, b] = [b, a]
      onMerge(a, b, peak[a], peak[b], d[i])
      parent[b] = a
    }
  }
}

const average = points => {
  const result = [0, 0, 0]
  for (const p of points) for (let k = 0; k < 3; k++) result[k] += p[k] / points.length
  return result
}

export function inferFingerBranches(points, neighbors, diagnostics = {}) {
  const fail = reason => { diagnostics.reason = reason; return null }
  diagnostics.vertices = points.length
  if (points.length < 40 || neighbors.length !== points.length) return fail('insufficient surface')
  let extent = 0, nearest = Infinity
  for (const p of points) {
    const r = Math.hypot(...p)
    if (!Number.isFinite(r)) return fail('invalid vertex')
    extent = Math.max(extent, r)
    nearest = Math.min(nearest, r)
  }
  if (!(extent > 0) || nearest > extent * .45) return fail('wrist outside surface')
  const d = wristDistances(points, neighbors, Math.max(nearest * 1.1, extent * .18))
  const order = Array.from(d.keys()).filter(i => Number.isFinite(d[i])).sort((a, b) => d[b] - d[a])
  diagnostics.reachable = order.length
  if (order.length < points.length * .9 || !order.length) return fail('disconnected surface')
  const longest = d[order[0]]
  if (!(longest > extent * .4)) return fail('surface too short')
  const peaks = [{ id: order[0], prominence: longest }]
  sweep(order, neighbors, d, (a, b, winner, loser, saddle) => {
    const prominence = d[loser] - saddle
    if (prominence > longest * .12) peaks.push({ id: loser, prominence })
  })
  // Do not fabricate digits if the geometry has fused fingers or ambiguous branches.
  diagnostics.branches = peaks.length
  if (peaks.length !== 5) return fail('expected five distinct distal branches')
  const selected = new Set(peaks.map(p => p.id))
  const members = new Map()
  const bases = new Map()
  sweep(order, neighbors, d, (a, b, winner, loser, saddle) => {
    const left = members.get(a) || (selected.has(a) ? [a] : [])
    const right = members.get(b) || (selected.has(b) ? [b] : [])
    if (left.length && right.length) {
      for (const id of [...left, ...right]) if (!bases.has(id)) bases.set(id, saddle)
    }
    if (left.length || right.length) members.set(a, [...left, ...right])
    members.delete(b)
  })
  const branches = []
  const assigned = new Set()
  for (const { id } of peaks) {
    const base = bases.get(id)
    const length = d[id] - base
    if (!Number.isFinite(base) || length < longest * .12 || base < longest * .12) return fail('ambiguous digit base')
    const queue = [id], seen = new Set(queue)
    for (let k = 0; k < queue.length; k++) {
      for (const j of neighbors[queue[k]]) {
        if (d[j] <= base || seen.has(j)) continue
        seen.add(j)
        queue.push(j)
      }
    }
    if (queue.length < 12 || queue.some(i => assigned.has(i))) return fail('overlapping digit branches')
    queue.forEach(i => assigned.add(i))
    const centers = []
    for (const t of [.08, .38, .69, .94]) {
      const band = queue.filter(i => Math.abs((d[i] - base) / length - t) < .13)
      if (band.length < 2) return fail('insufficient digit cross-section')
      centers.push(average(band.map(i => points[i])))
    }
    if (centers.slice(1).some((p, i) => distance(p, centers[i]) < length * .08)) return fail('collapsed joint centers')
    branches.push({ centers, vertices: queue.map(i => ({ id: i, t: (d[i] - base) / length })) })
  }
  // Thumb is the isolated basal branch; order the remaining digits across the palm.
  const ranked = branches.map((branch, i) => ({
    i, isolation: Math.min(...branches.filter((_, j) => i !== j)
      .map(other => distance(branch.centers[0], other.centers[0])))
  })).sort((a, b) => b.isolation - a.isolation)
  if (ranked[0].isolation < ranked[1].isolation * 1.12) return fail('thumb ambiguous')
  const thumb = branches[ranked[0].i]
  const others = branches.filter(b => b !== thumb)
  const along = average(others.map(b => b.centers[3].map((x, i) => x - b.centers[0][i])))
  const alongLength = Math.hypot(...along)
  if (!(alongLength > 0)) return fail('invalid palm direction')
  const unit = along.map(x => x / alongLength)
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)
  const lengths = others.map(b => distance(b.centers[0], b.centers[3])).sort((a, b) => a - b)
  const median = (lengths[1] + lengths[2]) / 2
  diagnostics.proportions = {
    relativeLengths: lengths.map(length => length / median),
    relativeThumb: distance(thumb.centers[0], thumb.centers[3]) / median,
    alignment: others.map(b => {
      const direction = b.centers[3].map((x, i) => x - b.centers[0][i])
      return dot(direction, unit) / Math.hypot(...direction)
    })
  }
  // Palm corners and mesh seams can also be persistent peaks. Require four
  // elongated, similarly directed distal digits, not just five components.
  if (distance(thumb.centers[0], thumb.centers[3]) < median * .35 ||
    others.some(b => {
      const direction = b.centers[3].map((x, i) => x - b.centers[0][i])
      return dot(direction, unit) < Math.hypot(...direction) * .65
    })) return fail('implausible finger proportions')
  const across = average(others.map(b => b.centers[3])).map((x, i) => x - thumb.centers[3][i])
  const parallel = dot(across, unit)
  const lateral = across.map((x, i) => x - parallel * unit[i])
  if (Math.hypot(...lateral) < alongLength * .15) return fail('invalid lateral direction')
  others.sort((a, b) => dot(a.centers[3], lateral) - dot(b.centers[3], lateral))
  const orderedLengths = others.map(b => distance(b.centers[0], b.centers[3]) / median)
  diagnostics.proportions.orderedLengths = orderedLengths
  // Only the anatomically outermost digit may be shorter than the generic
  // half-median threshold, and only with strong direction and base separation.
  // The observed female right ratio is .463; keep all topology checks intact.
  const pinky = others[3]
  const pinkyDirection = pinky.centers[3].map((x, i) => x - pinky.centers[0][i])
  const lateralUnit = lateral.map(x => x / Math.hypot(...lateral))
  const baseGap = dot(pinky.centers[0], lateralUnit) - dot(others[2].centers[0], lateralUnit)
  const shortPinky = orderedLengths[3] >= .42 && baseGap > median * .08 &&
    dot(pinkyDirection, unit) >= Math.hypot(...pinkyDirection) * .95
  if (orderedLengths.slice(0, 3).some(ratio => ratio < .5) ||
    (orderedLengths[3] < .5 && !shortPinky)) return fail('implausible finger proportions')
  return [thumb, ...others].map((branch, i) => ({ ...branch, name: ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'][i] }))
}

// Keep all other original skin influences untouched. Blend along the digit,
// using one extra free slot where available; otherwise keep four influences.
export function fingerBlend(t) {
  const knots = [0, .16, .32, .44, .63, .75, 1]
  const labels = [-1, 0, 0, 1, 1, 2, 2]
  const v = Math.max(0, Math.min(1, t))
  for (let i = 1; i < knots.length; i++) {
    if (v > knots[i]) continue
    const f = (v - knots[i - 1]) / (knots[i] - knots[i - 1])
    if (labels[i - 1] === labels[i]) return [[labels[i], 1]]
    return [[labels[i - 1], 1 - f], [labels[i], f]].filter(([, weight]) => weight > 0)
  }
  return [[2, 1]]
}

// Replace only the original hand influence; preserve other indices and weights.
export function redistributeHandInfluence(indices, weights, handIndex, digitIndices, t) {
  const slot = indices.findIndex((index, i) => index === handIndex && weights[i] > 0)
  if (slot < 0 || !Number.isFinite(t)) return
  const blend = fingerBlend(t).map(([joint, weight]) => [joint < 0 ? handIndex : digitIndices[joint], weight])
  const original = weights[slot]
  const spare = weights.findIndex((weight, i) => i !== slot && weight === 0)
  if (blend.length === 1 || spare < 0) {
    const strongest = blend.reduce((a, b) => a[1] >= b[1] ? a : b)
    indices[slot] = strongest[0]
    return
  }
  indices[slot] = blend[0][0]
  weights[slot] = original * blend[0][1]
  indices[spare] = blend[1][0]
  weights[spare] = original * blend[1][1]
}
