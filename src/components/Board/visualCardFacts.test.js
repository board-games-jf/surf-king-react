import { visualCardFacts, visualReasonFact } from './r1FeedbackVisuals'
const fixed = {ruleset:'R1'}, dynamic = {ruleset:'R1',boardSize:34}, classic = {}
test('visual facts preserve distinct edition effects and ranges', () => {
    const range = facts => facts.find(f => f.label==='range')?.values.n
    expect(range(visualCardFacts(fixed,'Big wave'))).toBe(2)
    expect(range(visualCardFacts(dynamic,'Big wave'))).toBe(3)
    expect(range(visualCardFacts(dynamic,'Sunburn'))).toBe(4)
    expect(visualCardFacts(classic,'Tsunami').map(f=>f.label)).toEqual(['column','back'])
    expect(visualCardFacts(fixed,'Tsunami').some(f=>f.label==='min')).toBe(true)
    expect(visualCardFacts(classic,'Lifeguard float').find(f=>f.label==='recover').values.n).toBe(2)
    expect(visualCardFacts(fixed,'Lifeguard float').find(f=>f.label==='recover').values.n).toBe(3)
    expect(visualCardFacts(dynamic,'Hang loose').some(f=>f.value==='+1')).toBe(true)
    expect(visualCardFacts(fixed,'Hang loose').some(f=>f.value==='+1')).toBe(false)
    expect(visualCardFacts(undefined,'Tsunami')).toEqual([])
})

test('unavailable summaries use known rule reasons without guessing legality', () => {
    expect(visualReasonFact('Attacks unlock in round 2.')).toEqual({kind:'clock',label:'round2'})
    expect(visualReasonFact('No opponent within 4 hexes.')).toEqual({kind:'range',label:'noRival',values:{n:4}})
    expect(visualReasonFact('A new engine reason.')).toBeNull()
})
