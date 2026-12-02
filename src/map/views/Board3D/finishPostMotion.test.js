import { sampleOceanHeight } from './createCoastalScenery'
import { sampleFinishPostMotion } from './finishPostMotion'

test.each([-6.74, -2.77, 2.77, 6.74])('anchored finish post and wave contact stay bounded at x=%s', x => {
    let splashCount = 0
    const z = -7.5125
    for (let i = 0; i < 720; i++) {
        const t = i / 30
        const motion = sampleFinishPostMotion(x, z, t, false, sampleOceanHeight)
        expect(Math.abs(motion.leanX)).toBeLessThanOrEqual(.018)
        expect(Math.abs(motion.leanZ)).toBeLessThanOrEqual(.018)
        expect(motion.foam).toHaveLength(2)
        for (const foam of motion.foam) {
            expect(foam.y).toBeCloseTo(sampleOceanHeight(x, z, t) + .033)
            expect(foam.radius).toBeGreaterThanOrEqual(.17)
            expect(foam.radius).toBeLessThanOrEqual(.47)
            expect(foam.opacity).toBeGreaterThanOrEqual(0)
            expect(foam.opacity).toBeLessThanOrEqual(.54)
        }
        expect(motion.reflectionY).toBeCloseTo(sampleOceanHeight(x, z + .23, t) + .022)
        expect(motion.splash).toHaveLength(3)
        motion.splash.filter(drop => drop.visible).forEach(drop => {
            splashCount++
            expect(drop.y).toBeGreaterThanOrEqual(sampleOceanHeight(x, z, t))
            expect(drop.y).toBeLessThanOrEqual(.46)
        })
    }
    expect(splashCount).toBeGreaterThan(0)
})

test('reduced motion is static and never emits splash particles', () => {
    const initial = sampleFinishPostMotion(2, -7.5, 0, true, sampleOceanHeight)
    expect(sampleFinishPostMotion(2, -7.5, 87, true, sampleOceanHeight)).toEqual(initial)
    expect(initial.leanX).toBe(0)
    expect(initial.leanZ).toBe(0)
    expect(initial.splash.every(drop => !drop.visible)).toBe(true)
})
