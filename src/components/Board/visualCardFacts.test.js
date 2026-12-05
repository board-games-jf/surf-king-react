import { visualCardFacts, visualReasonFact } from './r1FeedbackVisuals'
const fixed = {ruleset:'R1'}, dynamic = {ruleset:'R1',boardSize:34}, classic = {}
test('visual facts preserve distinct edition effects and ranges', () => {
    const range = facts => facts.find(f => ['rangeUpTo','rangeOne'].includes(f.label))?.values.n
    expect(range(visualCardFacts(fixed,'Big wave'))).toBe(2)
    expect(range(visualCardFacts(dynamic,'Big wave'))).toBe(3)
    expect(range(visualCardFacts(dynamic,'Sunburn'))).toBe(4)
    expect(visualCardFacts(classic,'Tsunami').map(f=>f.label)).toEqual(['column','back'])
    expect(visualCardFacts(fixed,'Tsunami').some(f=>f.label==='energyFloor')).toBe(true)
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

test('placement facts state the trigger and removal without ambiguous arrows', () => {
    expect(visualCardFacts(fixed,'Stone').map(f=>f.label)).toEqual(['placeHex','rangeUpTo','entryEnergy','removed'])
    expect(visualCardFacts(fixed,'Stone').find(f=>f.label==='entryEnergy').values.n).toBe('−1')
})

test.each([[fixed,5],[dynamic,5],[classic,4]])('Island explains the entry gain and edition energy cap (%p)', (G,cap) => {
    const facts = visualCardFacts(G,'Island')
    expect(facts.find(f=>f.label==='entryEnergy').values.n).toBe('+2')
    expect(facts.find(f=>f.label==='cap').values.n).toBe(cap)
})


test('Coconut keeps Dynamic movement recovery distinct from Classic immediate recovery', () => {
    expect(visualCardFacts(dynamic,'Coconut').map(f=>f.label)).toEqual(['self','movementEnergy','thisTurn','cap'])
    expect(visualCardFacts(classic,'Coconut').map(f=>f.label)).toEqual(['self','full','cap'])
})
