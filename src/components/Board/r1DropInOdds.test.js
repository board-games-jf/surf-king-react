import { getDropInAdvantage, getDropInTone } from './r1DropInOdds'
import { getDropInAdvantage as getRuleOdds } from '../../game/r1/r1DropInOdds'

test.each([
    [2, 1, 1, 15, 0, 21, 0],
    [2, 2, 1, 55, 0, 161, 0],
    [3, 1, 2, 125, 0, 91, 0],
    [3, 2, 2, 295, 420, 581, 420],
])('exact defender-wins-ties odds %i/%i energy, %i attack dice', (a, d, n, f, b, u, m) => {
    expect(getDropInAdvantage(a, d, n)).toMatchObject({
        favorable: f, balanced: b, unfavorable: u, mutual: m, noDamage: 0, maxLoss: Math.min(n, d),
    })
})

test.each([
    [2, 1, 1, 15 / 36, 'balanced'],
    [2, 2, 1, 0.10609567901234568, 'unfavorable'],
    [3, 2, 1, 0.271133401920439, 'unfavorable'],
    [3, 2, 2, 0.3626543209876543, 'balanced'],
    [3, 1, 2, 0.7542438271604939, 'favorable'],
    [3, 5, 2, 0.04913481237779884, 'unfavorable'],
    [5, 5, 2, 0.1919099210141627, 'unfavorable'],
    [4, 2, 1, 0.4985780397291868, 'balanced'],
    [4, 2, 2, 0.5196172815691207, 'balanced'],
])('cumulative chance and presentation tone %i/%i energy, %i dice', (a, d, n, expected, tone) => {
    const odds = getDropInAdvantage(a, d, n)
    expect(odds.position).toBeCloseTo(expected, 10)
    expect(odds.tone).toBe(tone)
})

test.each([
    [0, 'unfavorable'], [1 / 3 - 1e-9, 'unfavorable'],
    [1 / 3, 'balanced'], [0.5, 'balanced'], [2 / 3, 'balanced'],
    [2 / 3 + 1e-9, 'favorable'], [1, 'favorable'],
])('visual zone at %f is %s', (p, tone) => {
    expect(getDropInTone(p)).toBe(tone)
})

test('all legal previews retain authoritative odds and only override presentation tone', () => {
    for (let a = 2; a <= 5; a++) {
        for (let d = 1; d <= 5; d++) {
            for (let n = 1; n <= Math.min(2, a - 1); n++) {
                const rules = getRuleOdds(a, d, n)
                expect(getDropInAdvantage(a, d, n)).toEqual({ ...rules, tone: getDropInTone(rules.position) })
            }
        }
    }
    expect(getDropInAdvantage(2, 2, 2)).toBeNull()
    expect(getDropInAdvantage(1, 2, 1)).toBeNull()
    expect(getDropInAdvantage(3, 0, 1)).toBeNull()
    expect(getDropInAdvantage(3, 2, 0)).toBeNull()
})
