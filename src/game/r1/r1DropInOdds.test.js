import { r1DropInLosses } from './SurfKingR1'
import { getDropInAdvantage } from './r1DropInOdds'

test.each([
    [[6], [6], { attackerLoss: 1, defenderLoss: 0 }],
    [[6, 4], [6, 3], { attackerLoss: 1, defenderLoss: 1 }],
    [[6, 4], [6, 4], { attackerLoss: 2, defenderLoss: 0 }],
    [[6, 4], [6], { attackerLoss: 1, defenderLoss: 0 }],
    [[6], [5, 4], { attackerLoss: 0, defenderLoss: 1 }],
])('sorted pair results: attack %j, defense %j', (attack, defense, expected) => {
    expect(r1DropInLosses(attack, defense)).toEqual(expected)
})

test('exact one-die odds include all six tied outcomes in attacker losses', () => {
    const odds = getDropInAdvantage(2, 1, 1)
    expect(odds.total).toBe(36)
    expect(odds.transitions.get('0:1')).toBe(15)
    expect(odds.transitions.get('1:0')).toBe(21)
    expect(odds.noDamage).toBe(0)
    expect(odds.position).toBeCloseTo(15 / 36, 12)
    expect(odds.tone).toBe('unfavorable')
})

test('exact two-dice pair distribution and repeated-attack probability', () => {
    const odds = getDropInAdvantage(3, 2, 2)
    expect(odds.total).toBe(1296)
    expect(odds.transitions.get('0:2')).toBe(295)
    expect(odds.transitions.get('1:1')).toBe(420)
    expect(odds.transitions.get('2:0')).toBe(581)
    expect(odds.position).toBeCloseTo((295 + 420 * 15 / 36) / 1296, 12)
    expect(odds.noDamage).toBe(0)
    expect(odds.tone).toBe('unfavorable')
})

test('all legal energy and dice combinations spend exactly the matched pairs', () => {
    for (let attacker = 2; attacker <= 5; attacker++) {
        for (let defender = 1; defender <= 5; defender++) {
            for (let dice = 1; dice <= Math.min(2, attacker - 1); dice++) {
                const odds = getDropInAdvantage(attacker, defender, dice)
                expect(odds.position).toBeGreaterThanOrEqual(0)
                expect(odds.position).toBeLessThanOrEqual(1)
                expect(odds.maxLoss).toBeLessThanOrEqual(attacker - 1)
                expect(odds.noDamage).toBe(0)
                for (const key of odds.transitions.keys()) {
                    const [a, d] = key.split(':').map(Number)
                    expect(a + d).toBe(Math.min(dice, 2, defender))
                }
            }
        }
    }
})
