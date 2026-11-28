// Victory presentation only. Preserve the selected shape's relative dimensions.
export function victoryBoardLayout(athleteHeight, shape) {
  const height = Math.max(.1, athleteHeight)
  const scale = height / 1.75
  return {
    scale,
    lean: Math.PI / 18,
    sideOffset: height * .43 + shape.halfWidth * scale,
    forwardOffset: height * .04,
    burial: height * .025
  }
}

export const VICTORY_SCENERY_SCALE = Object.freeze({
  umbrella: .66, chair: .68, plant: .75, hut: .76, lifeguard: .72, cooler: .68, ball: .65, star: .40
})
