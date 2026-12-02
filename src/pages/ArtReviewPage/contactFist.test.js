import { buildContactGeometry, digitPositions, solveContactFist } from './contactFist'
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
