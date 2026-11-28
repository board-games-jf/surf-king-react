// Victory presentation only. Preserve the selected shape's relative dimensions.
export function victoryBoardLayout(athleteHeight, shape) {
  const height = Number.isFinite(athleteHeight) && athleteHeight > .1 ? athleteHeight : 1.75
  const scale = height / 1.75
  return {
    scale,
    lean: Math.PI / 18,
    sideOffset: height * .43 + shape.halfWidth * scale,
    // Slightly inland of the feet, not over the sloping waterline.
    forwardOffset: -height * .10,
    burial: height * .025
  }
}

export const VICTORY_SCENERY_SCALE = Object.freeze({
  umbrella: .66, chair: .68, plant: .75, hut: .76, lifeguard: .72, cooler: .68, ball: .65, star: .40
})

/** Fit projected subject bounds into a safe rectangle, preserving view direction.
 * Points are expressed in an orthonormal camera basis, with +z toward the lens.
 * Unlike a fixed camera offset, this also reserves room for the winner overlay.
 */
export function fitVictoryFrame(points, verticalFov, aspect, preferredDistance, rightEdge = .88) {
  const tanY = Math.tan(verticalFov * Math.PI / 360)
  const tanX = tanY * Math.max(.05, aspect)
  const fitAxis = (key, tangent, lower, upper) => {
    let maxUpper = -Infinity, minLower = Infinity
    for (const point of points) {
      maxUpper = Math.max(maxUpper, point[key] + upper * tangent * point.z)
      minLower = Math.min(minLower, point[key] + lower * tangent * point.z)
    }
    return {
      distance: (maxUpper - minLower) / ((upper - lower) * tangent),
      shift: distance => (maxUpper - upper * tangent * distance + minLower - lower * tangent * distance) / 2
    }
  }
  const horizontal = fitAxis('x', tanX, -.90, rightEdge)
  const vertical = fitAxis('y', tanY, -.88, .88)
  const distance = Math.max(preferredDistance, horizontal.distance, vertical.distance, ...points.map(point => point.z + .25))
  return { distance, right: horizontal.shift(distance), up: vertical.shift(distance) }
}

export function victoryFrameRightEdge(time) {
  const t = Math.max(0, Math.min(1, (time - 4770) / (7000 - 4770)))
  return .88 - .78 * t * t * (3 - 2 * t)
}
