import { surfboardGeometry } from './surfboardGeometry'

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
