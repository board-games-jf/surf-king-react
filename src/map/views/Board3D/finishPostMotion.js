// Analytic, presentation-only motion sampled from the existing ocean surface.
// No timers, gameplay RNG or accumulated particle state.
const TAU = Math.PI * 2
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const mod = (x, m) => ((x % m) + m) % m

export const FINISH_SPLASH_COUNT = 3

export function sampleFinishPostMotion(x, z, elapsed, reduced, sampleHeight) {
    const t = reduced ? 0 : elapsed
    const height = sampleHeight(x, z, t)
    const swell = clamp((height + .095) / .16, 0, 1)
    const slopeX = (sampleHeight(x + .12, z, t) - sampleHeight(x - .12, z, t)) / .24
    const slopeZ = (sampleHeight(x, z + .12, t) - sampleHeight(x, z - .12, t)) / .24
    // Keep the pivot anchored below water; only the upper shaft flexes.
    const leanX = reduced ? 0 : clamp(slopeZ * .35, -.018, .018)
    const leanZ = reduced ? 0 : clamp(-slopeX * .35, -.018, .018)
    const foam = [0, 1].map(i => {
        const progress = reduced ? .35 + i * .35 : mod(t / 2.8 + x * .17 + z * .11 + i * .5, 1)
        const envelope = Math.sin(Math.PI * progress)
        return {
            radius: .17 + progress * .30,
            opacity: (.12 + swell * .42) * envelope,
            // Arc centers lie on opposite sides of the anchored shaft.
            angle: i * Math.PI + .20 + slopeX * 1.8,
            y: reduced ? .105 : height + .033,
        }
    })
    // The dominant x component is exactly the same phase as the ocean shader.
    // Once its crest reaches this post, short-lived droplets fan out and fall.
    const crestAge = mod((x * .67 + t * .72 - Math.PI / 2) / .72, TAU / .72)
    const splash = Array.from({ length: FINISH_SPLASH_COUNT }, (_, i) => {
        const age = crestAge - i * .075
        const life = .58 + i * .035
        const p = clamp(age / life, 0, 1)
        const visible = !reduced && age >= 0 && age < life && swell > .36
        const direction = (i - 1) * .9
        return {
            visible,
            x: Math.sin(direction) * (.13 + p * .25),
            z: Math.cos(direction) * (.13 + p * .27),
            y: height + .025 + Math.sin(Math.PI * p) * (.17 + swell * .16),
            scale: (.75 + i * .12) * (1 - p * .62),
        }
    })
    return {
        leanX, leanZ, foam, splash,
        reflectionY: reduced ? .105 : sampleHeight(x, z + .23, t) + .022,
        reflectionOpacity: .07 + swell * .12,
        reflectionStretch: .88 + swell * .46,
    }
}
