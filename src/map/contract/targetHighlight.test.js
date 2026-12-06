import { getMixedTargetBorderPaths, getHexHoverColors, stepHexHover, getHexTargetSegments, stepHexTarget } from './targetHighlight'

test.each([.5, 1, 3])('mixed perimeter at radius %s covers six edges without overlap', radius => {
    const [first, second] = getMixedTargetBorderPaths(radius)
    expect(first).toHaveLength(4)
    expect(second).toHaveLength(4)
    expect(first[3]).toEqual(second[0])
    expect(second[3]).toEqual(first[0])
    const vertices = [...first.slice(0, 3), ...second.slice(0, 3)]
    expect(new Set(vertices.map(p => p.join(','))).size).toBe(6)
    for (const path of [first, second]) {
        path.forEach(p => expect(Math.hypot(...p)).toBeCloseTo(radius))
        path.slice(1).forEach((p, i) => expect(Math.hypot(p[0] - path[i][0], p[1] - path[i][1])).toBeCloseTo(radius))
    }
})

test('hover takes 80 ms in either direction and honors reduced motion', () => {
    const half = stepHexHover(0, true, .04, false)
    expect(half).toBeCloseTo(.5)
    expect(stepHexHover(half, true, .04, false)).toBe(1)
    expect(stepHexHover(1, false, .08, false)).toBe(0)
    expect(stepHexHover(0, true, 0, true)).toBe(1)
    expect(stepHexHover(1, false, 0, true)).toBe(0)
    expect(getHexHoverColors('green', 'red')).toEqual(['green', 'red'])
    expect(getHexHoverColors(null, 'red')).toEqual(['red', 'red'])
    expect(getHexHoverColors(null, null, 'gray')).toEqual(['gray', 'gray'])
    expect(getHexHoverColors()).toEqual(['#f8ffff', '#f8ffff'])
})

 test('target segments retain semantics and enter/exit independently', () => {
    expect(getHexTargetSegments('move', true)).toEqual(['move', 'attack'])
    expect(getHexTargetSegments(null, true)).toEqual(['attack', 'attack'])
    expect(getHexTargetSegments('move', false)).toEqual(['move', 'move'])
    expect(getHexTargetSegments(null, false)).toEqual([null, null])
    expect(stepHexTarget(0, true, .06, false)).toBeCloseTo(.5)
    expect(stepHexTarget(.5, true, .06, false)).toBe(1)
    expect(stepHexTarget(1, false, .05, false)).toBeCloseTo(.5)
    expect(stepHexTarget(.5, false, .05, false)).toBe(0)
    expect(stepHexTarget(.5, true, 0, true)).toBe(1)
})
