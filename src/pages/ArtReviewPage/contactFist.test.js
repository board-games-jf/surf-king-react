import { buildContactGeometry, digitPositions, solveContactFist, solveContactGesture, straightDigitAngles } from './contactFist'
import { HAND_DIGITS, handGestureAngles } from './handGestures'

function fixture(side, scale) {
  const points = []
  const branches = HAND_DIGITS.map((name, i) => {
    const x = (i === 0 ? -2.5 : i - 2.5) * scale, y = (i === 0 ? 1 : 3) * scale
    const length = (i === 0 ? 2.8 : [4, 4.3, 4, 3.2][i - 1]) * scale
    const centers = [0, .34, .69, 1].map(t => [x, y + t * length, 0])
    const vertices = []
    for (let j = 1; j <= 20; j++) for (const z of [-.07, .07]) {
      vertices.push({ id: points.length, t: j / 20 })
      points.push([x, y + j / 20 * length, z * length])
    }
    return { name, centers, vertices, axes: Array.from({ length: 3 }, () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) }
  })
  for (let x = -3; x <= 3; x += .15) for (let y = 0; y <= 3; y += .15) for (const z of [-.2, .2]) {
    points.push([x * scale, y * scale, z * scale])
  }
  return buildContactGeometry(branches, points, [0, 0, side === 'Left' ? 1 : -1], [0, 1, 0], [1, 0, 0])
}

test('reduces fingertip contact error at both scales and handedness without changing segment lengths', () => {
  for (const side of ['Left', 'Right']) for (const scale of [.01, 1, 10]) {
    const geometry = fixture(side, scale)
    const initial = HAND_DIGITS.map(digit => [0, 1, 2].map(j => handGestureAngles('fist', digit, j, side)))
    const result = solveContactFist(geometry, initial, side)
    expect(result.diagnostics).toHaveLength(5)
    expect(result.diagnostics.every(d => d.after <= d.before + .005001)).toBe(true)
    expect(result.diagnostics.slice(1).reduce((sum, d) => sum + d.after, 0))
      .toBeLessThan(result.diagnostics.slice(1).reduce((sum, d) => sum + d.before, 0))
    geometry.digits.forEach((digit, i) => {
      const positions = digitPositions(digit, result.angles[i])
      const length = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]))
      for (let j = 0; j < 3; j++) {
        expect(length(positions[j], positions[j + 1])).toBeCloseTo(length(digit.centers[j], digit.centers[j + 1]), 7)
      }
    })
    expect(solveContactFist(geometry, initial, side)).toEqual(result)
  }
  expect(solveContactFist(null, [], 'Left')).toBeNull()
})

test('mixed gesture targets distinguish extended and folded digits across sides and scales', () => {
  const cases = { shaka: ['Thumb', 'Pinky'], thumbsUp: ['Thumb'], victory: ['Index', 'Middle'] }
  for (const side of ['Left', 'Right']) for (const scale of [.01, 1, 10]) {
    const geometry = fixture(side, scale)
    for (const [gesture, extended] of Object.entries(cases)) {
      const initial = HAND_DIGITS.map(digit => [0, 1, 2].map(j => handGestureAngles(gesture, digit, j, side)))
      const result = solveContactGesture(geometry, initial, side, gesture)
      expect(result.diagnostics.filter(d => d.mode === 'extended').map(d => d.digit)).toEqual(extended)
      for (const digit of result.diagnostics) {
        expect(digit.after).toBeLessThanOrEqual(digit.before + .005001)
        if (digit.mode === 'extended') {
          expect(digit.extension).toBeCloseTo(1, 7)
          expect(digit.alignment).toBeCloseTo(1, 7)
          expect(digit.segmentAlignment).toBeCloseTo(1, 7)
        } else if (digit.mode === 'folded') expect(digit.extension).toBeLessThan(.8)
      }
      expect(solveContactGesture(geometry, initial, side, gesture)).toEqual(result)
    }
  }
})

test('straightens each segment of a bent rest chain instead of only its endpoint', () => {
  const directions = [0, .35, .7].map(angle => [0, Math.cos(angle), Math.sin(angle)])
  const centers = [[0, 0, 0]]
  for (const y of directions) centers.push(centers[centers.length - 1].map((v, i) => v + y[i]))
  const digit = { centers, axes: directions.map(y => [[1, 0, 0], y, [0, -y[2], y[1]]]) }
  for (const side of [-1, 1]) {
    const target = [side * .42, Math.sqrt(1 - .42 ** 2), 0]
    const posed = digitPositions(digit, straightDigitAngles(digit, target))
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      expect(posed[j + 1][i] - posed[j][i]).toBeCloseTo(target[i], 9)
    }
  }
})

test('all six gestures use distinct geometry and a reachable opposed thumb', () => {
  for (const side of ['Left', 'Right']) for (const scale of [.01, 1, 10]) {
    const geometry = fixture(side, scale)
    for (const gesture of ['open', 'fist', 'shaka', 'thumbsUp', 'victory', 'relaxed']) {
      const initial = HAND_DIGITS.map(digit => [0, 1, 2].map(j => handGestureAngles(gesture, digit, j, side)))
      const result = solveContactGesture(geometry, initial, side, gesture)
      expect(result.diagnostics).toHaveLength(5)
      for (const d of result.diagnostics) {
        expect(d.after).toBeLessThanOrEqual(d.before + .005001)
        expect(d.target.every(Number.isFinite)).toBe(true)
        if (d.mode === 'opposed') {
          expect(d.extension).toBeLessThan(.9)
          expect(d.after).toBeLessThan(.2)
        } else if (d.mode === 'extended') {
          expect(d.segmentAlignment).toBeCloseTo(1, 7)
        } else if (d.mode === 'relaxed') {
          expect(d.bend).toBeGreaterThan(30)
          expect(d.extension).toBeGreaterThan(.8)
          expect(d.palmOffset).toBeGreaterThan(.25)
        }
      }
      if (gesture === 'open') expect(result.diagnostics.every(d => d.mode === 'extended')).toBe(true)
      if (gesture === 'relaxed') expect(result.diagnostics.every(d => d.mode === 'relaxed')).toBe(true)
    }
  }
})

test('all six poses remain distinct and keep finite, deterministic joint offsets', () => {
  for (const side of ['Left', 'Right']) for (const scale of [.01, 1, 10]) {
    const geometry = fixture(side, scale)
    const signatures = new Set()
    for (const gesture of ['open', 'fist', 'shaka', 'thumbsUp', 'victory', 'relaxed']) {
      const initial = HAND_DIGITS.map(digit => [0, 1, 2].map(j => handGestureAngles(gesture, digit, j, side)))
      const result = solveContactGesture(geometry, initial, side, gesture)
      expect(result.angles.flat(2).every(angle => Number.isFinite(angle) && Math.abs(angle) <= 180)).toBe(true)
      signatures.add(JSON.stringify(result.angles))
      expect(solveContactGesture(geometry, initial, side, gesture)).toEqual(result)
    }
    expect(signatures.size).toBe(6)
  }
})
