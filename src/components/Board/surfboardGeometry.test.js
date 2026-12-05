import { surfboardGeometry, surfboardBand, surfboardAttackFace, surfboardRimDepth, surfboardTailArtwork, surfboardTailWoodMask } from './surfboardGeometry'

test('original surfboard template is retained at its reference dimensions', () => {
    expect(surfboardGeometry(360, 128)).toEqual({
        width: 360, height: 128,
        outline: 'M24 10 Q68 3 120 3 L250 3 Q318 3 355 64 Q318 125 250 125 L120 125 Q68 125 24 118 Q0 64 24 10Z',
        rail: 'M28 15 Q72 8 120 8 L250 8 Q313 8 348 64 Q313 120 250 120 L120 120 Q72 120 28 113 Q7 64 28 15Z',
        stringer: 'M10 64 H350',
    })
})

test('expansion changes the middle span, not the height or curvature of the ends', () => {
    const small = surfboardGeometry(180, 72)
    const large = surfboardGeometry(340, 72)
    const numbers = path => path.match(/-?\\d+(?:\\.\\d+)?/g).map(Number)
    const a = numbers(small.outline), b = numbers(large.outline)
    expect(a.slice(0,6)).toEqual(b.slice(0,6))
    expect(b[6] - a[6]).toBe(160)
    expect(b[10] - a[10]).toBe(160)
    expect(a.slice(-8)).toEqual(b.slice(-8))
    expect(small.height).toBe(large.height)
})

test('adjacent surfboard bands share a curved seam at every density', () => {
    for (const height of [60, 72, 90, 108]) {
        const a = surfboardBand(360, height, 0, 100)
        const b = surfboardBand(360, height, 100, 180)
        expect(a.seam).toBe(`M100 0 Q${100 + Math.min(height * .36, 30)} ${height / 2} 100 ${height}`)
        expect(b.path).toContain(`H100 Q${100 + Math.min(height * .36, 30)} ${height / 2} 100 0Z`)
        expect(surfboardBand(360, height, 180, 360).seam).toBeNull()
    }
})

test('attack art covers the inset face without distortion and with a bounded focal crop', () => {
    for (const height of [60, 72, 90, 108]) {
        for (const span of [48, 84, 105, 126]) {
            const face = surfboardAttackFace(height, 100, 100 + span)
            expect(face.width / face.height).toBeCloseTo(180 / 120)
            expect(face.x).toBeLessThanOrEqual(face.left + .000001)
            expect(face.x + face.width).toBeGreaterThanOrEqual(face.left + face.faceWidth - .000001)
            expect(face.y).toBeLessThanOrEqual(face.top + .000001)
            expect(face.y + face.height).toBeGreaterThanOrEqual(face.top + face.faceHeight - .000001)
            expect(face.path).toMatch(/^M.*Z$/)
        }
    }
})


test('attack face follows the actual curved seams at every height', () => {
    for (const height of [60, 72, 90, 108]) {
        const start = 100, end = 194
        const face = surfboardAttackFace(height, start, end)
        const bend = Math.min(height * .36, 30)
        const inset = Math.min(height * .012, (end - start) * .04)
        const offset = 2 * bend * (face.top / height) * (1 - face.top / height)
        expect(face.left).toBeCloseTo(start + offset + inset)
        expect(face.left + face.faceWidth).toBeCloseTo(end + bend / 2 - inset)
        const depth = surfboardRimDepth(height)
        const y = n => height * n / 128 * depth.scaleY + depth.translateY
        expect(y(64)).toBeCloseTo(height / 2)
        expect(y(3)).toBeGreaterThan(0)
        expect(y(125)).toBeLessThan(height)
    }
})


test('painted inventory tail keeps its exact aspect ratio and focal placement as the deck grows', () => {
    for (const height of [60, 72, 90, 108]) {
        const a = surfboardTailArtwork(360, height)
        const b = surfboardTailArtwork(540, height)
        expect(a).toEqual(b)
        expect(a.width / a.height).toBeCloseTo(384 / 256)
        expect(a.y).toBeCloseTo(height * 8 / 128)
        expect(a.y + a.height).toBeCloseTo(height * 120 / 128)
        expect(a.repeatWidth / a.height).toBeCloseTo(128 / 256)
        const narrow = surfboardTailArtwork(100, height)
        expect(narrow.x).toBeLessThanOrEqual(a.x)
        expect(narrow.width / narrow.height).toBeCloseTo(1.5)
    }
})


test('inventory wood mask is registered to the source pixels and extends only to its own band', () => {
    for (const height of [60, 72, 90, 108]) {
        const art = surfboardTailArtwork(360, height)
        const a = surfboardTailWoodMask(art, 110, height)
        const b = surfboardTailWoodMask(art, 160, height)
        expect(a.transform).toBe(b.transform)
        expect(a.transform).toBe(`translate(${art.x} ${art.y}) scale(${art.height / 256})`)
        expect(a.path.split(' H')[0]).toBe(b.path.split(' H')[0])
        expect(a.path).toContain('91 122')
        expect(Number(b.path.match(/ H([\d.]+)/)[1])).toBeGreaterThanOrEqual(Number(a.path.match(/ H([\d.]+)/)[1]))
    }
})
