// Shared dimensions of the existing shoreline mesh and its sandy ramp.
export const SHORE_BASE_Z = -9.85
export const SHORE_CURVE = .014
export const BEACH_TOP_Y = .51
export const SHORE_RAMP_HALF_WIDTH = .65
export function shoreZ(x) {
  return SHORE_BASE_Z - x * x * SHORE_CURVE + Math.sin(x * .5) * .12
}
export function sampleShoreHeight(x, z) {
  const inland = shoreZ(x) - z
  if (inland >= SHORE_RAMP_HALF_WIDTH) return BEACH_TOP_Y
  const fraction = Math.max(0, Math.min(1, (inland + SHORE_RAMP_HALF_WIDTH) / (2 * SHORE_RAMP_HALF_WIDTH)))
  return Math.max(0, Math.min(BEACH_TOP_Y, -.12 + .64 * fraction))
}
