import { sampleBoardTravel } from './sampleBoardTravel'
import { BOARD_LAYOUT } from '../layout/boardLayout'
import { sampleGlideTravel, sampleCycloneTravel, sharedTravelProgress, sampleLifecycleMotion } from '../views/Board3D/surferMotion'

const glide = { kind: 'glide', from: 8, to: 22, startedAt: 1000, durationMs: 950 }
const route = { kind: 'route', from: 8, via: 15, to: 22, startedAt: 1000, durationMs: 1750 }

test.each([glide, route])('absolute clock preserves endpoints, reduced motion and view resume for %s', motion => {
    const from = BOARD_LAYOUT[motion.from], to = BOARD_LAYOUT[motion.to]
    const begin = sampleBoardTravel(motion, 1000), finish = sampleBoardTravel(motion, 10000)
    expect(begin.x).toBeCloseTo(from.x, 8)
    expect(begin.z).toBeCloseTo(from.z, 8)
    expect(finish.x).toBeCloseTo(to.x, 8)
    expect(finish.z).toBeCloseTo(to.z, 8)
    expect(finish.lift).toBeCloseTo(0, 8)
    expect(sampleBoardTravel(motion, 1010, true)).toEqual(finish)
    expect(sharedTravelProgress(motion, 999)).toBe(0)
    expect(sharedTravelProgress(motion, 10000)).toBe(1)
    expect(sharedTravelProgress({ ...motion, startedAt: null }, 2000)).toBe(0)
    for (let t = 0; t <= 100; t++) {
        const now = 1000 + motion.durationMs * t / 100
        const progress = sharedTravelProgress(motion, now)
        const twoD = sampleBoardTravel(motion, now)
        const via = BOARD_LAYOUT[motion.via]
        const threeD = motion.kind === 'route' ?
            sampleCycloneTravel(progress, from, via, to, Math.atan2(from.z - via.z, via.x - from.x)) :
            sampleGlideTravel(progress, from, to)
        expect(twoD).toEqual(threeD)
        expect(Object.values(twoD).every(Number.isFinite)).toBe(true)
    }
})

test('a cyclone reaches its real obstacle and rises before the ejection, not a direct glide', () => {
    const via = BOARD_LAYOUT[route.via]
    const entry = sampleBoardTravel(route, 1000 + route.durationMs * .25)
    expect(entry.x).toBeCloseTo(via.x, 8)
    expect(entry.z).toBeCloseTo(via.z, 8)
    expect(sampleBoardTravel(route, 1000 + route.durationMs * .55).lift).toBeGreaterThan(0)
    expect(sampleBoardTravel({ ...route, via: 99 }, 1500)).toBe(null)
})

test('landing offset ends in the selected shared cell slot', () => {
    const end = sampleBoardTravel(glide, 2000, false, 0, .56)
    expect(end.x).toBeCloseTo(BOARD_LAYOUT[glide.to].x + .56, 8)
})

test('jump and swap use the same absolute phase and exact endpoints in each renderer', () => {
    const jump = { ...glide, style: 'jump', delayMs: 350, durationMs: 1450 }
    const swap = { ...glide, style: 'swap' }
    const from = BOARD_LAYOUT[glide.from], to = BOARD_LAYOUT[glide.to]
    expect(sharedTravelProgress(jump, 1349)).toBe(0)
    expect(sharedTravelProgress(jump, 2075)).toBeCloseTo(.5, 8)
    expect(sampleBoardTravel(jump, 2075).lift).toBeGreaterThan(1.2)
    expect(sampleBoardTravel(jump, 2800).lift).toBe(0)
    expect(sampleBoardTravel(jump, 2800).x).toBe(to.x)
    const other = { ...swap, from: swap.to, to: swap.from }
    const a = sampleBoardTravel(swap, 1475), b = sampleBoardTravel(other, 1475)
    expect(Math.hypot(a.x-b.x, a.z-b.z)).toBeGreaterThan(1)
    expect(sampleBoardTravel(swap, 1950).x).toBe(to.x)
    expect(sampleBoardTravel(swap, 1000).x).toBe(from.x)
})

test.each(['fall', 'recover'])('absolute lifecycle resumes correctly and respects reduced motion: %s', kind => {
    const durationMs = kind === 'fall' ? 1080 : 2200
    const cue = { kind, startedAt: 1000, durationMs }
    expect(sampleLifecycleMotion(cue, 1000).value).toBe(kind === 'fall' ? 0 : 1)
    expect(sampleLifecycleMotion(cue, 1000 + durationMs / 2).value).toBeCloseTo(.5, 8)
    expect(sampleLifecycleMotion(cue, 1000 + durationMs / 2).remount).toBe(kind === 'recover')
    expect(sampleLifecycleMotion(cue, 1000 + durationMs + 100).value).toBe(kind === 'fall' ? 1 : 0)
    expect(sampleLifecycleMotion(cue, 1000, true).value).toBe(kind === 'fall' ? 1 : 0)
})
