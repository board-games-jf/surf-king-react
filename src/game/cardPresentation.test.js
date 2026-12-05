import { captureClassicCard, resolvedClassicCard, collectCardCue } from './cardPresentation'

const fixture = (name = 'Sunburn') => ({
    players: [{ position: 0, cellPosition: 8, energy: 4, cards: [{ Name: name, secret: 'hidden' }] },
        { position: 1, cellPosition: 15, energy: 1, cards: [{ Name: 'secret' }] }],
    cells: Array.from({ length: 53 }, (_, id) => id === 15 ? { player: { position: 1 } } : {}),
})

test('Classic metadata records actual loss and no private card data', () => {
    const G = fixture('Big wave')
    const before = captureClassicCard(G, '0', 0, [15])
    G.players[1].energy = 0
    G.players[0].cards = []
    const event = resolvedClassicCard(G, before)
    expect(event.amount).toBe(1)
    expect(event.targetId).toBe(1)
    expect(event.name).toBe('Big wave')
    expect(event.id).toBe(1)
    expect(JSON.stringify(event).includes('secret')).toBe(false)
    const cue = collectCardCue(G, { ...G, cardVisualEvent: event })
    expect(cue.direction).toBe('loss')
    expect(cue.amount).toBe(1)
    expect(cue.classic).toBe(true)
    expect(collectCardCue({ ...G, cardVisualEvent: event }, { ...G, cardVisualEvent: event })).toBe(null)
})

test('Classic recovery and Tsunami do not inherit R1 damage or recovery amounts', () => {
    const G = fixture('Lifeguard float')
    G.players[0].energy = 0
    const before = captureClassicCard(G, 0, 0, [])
    G.players[0].energy = 2
    expect(resolvedClassicCard(G, before).amount).toBe(2)
    G.players[0].cards = [{ Name: 'Tsunami' }]
    const tsunami = captureClassicCard(G, 0, 0, [15])
    G.players[1].cellPosition = 22
    G.players[1].energy = 0
    const event = resolvedClassicCard(G, tsunami)
    expect(event.affected).toEqual([1])
    expect(event.amount).toBe(0)
    expect(collectCardCue(G, { ...G, cardVisualEvent: event }).direction).toBe(null)
})

test('R1 cue keeps actual data and rejects hidden or invalid fields', () => {
    const G = { ...fixture(), ruleset: 'R1', activeCellIds: [8, 15] }
    const event = { id: 3, name: 'Tsunami', playerId: 0, targetId: 1, to: 15,
        origin: 8, targetOrigin: 15, amount: 1, hidden: 'secret' }
    const cue = collectCardCue(G, { ...G, cardVisualEvent: event })
    expect(cue.amount).toBe(1)
    expect(cue.direction).toBe('loss')
    expect(cue.classic).toBe(false)
    expect(JSON.stringify(cue).includes('secret')).toBe(false)
    expect(collectCardCue(G, { ...G, cardVisualEvent: { ...event, name: 'unknown' } })).toBe(null)
    expect(collectCardCue(G, { ...G, cardVisualEvent: { ...event, playerId: 99 } })).toBe(null)
    expect(collectCardCue(G, { ...G, cardVisualEvent: { ...event, to: 22 } }).to).toBe(null)
})


test.each([1, 0])('Hang Loose projects actual gain %i and retains its full clip', amount => {
    const G = { ...fixture(), ruleset: 'R1' }
    const event = { id: 1, name: 'Hang loose', playerId: 0, origin: 8, amount, discarded: false }
    const current = { ...G, cardVisualEvent: event }
    expect(collectCardCue(G, current)).toMatchObject({
        name: 'Hang loose', playerId: 0, direction: 'gain', amount,
        durationMs: amount > 0 ? 3000 : 2000, discarded: false,
    })
    expect(collectCardCue(current, current)).toBeNull()
})
