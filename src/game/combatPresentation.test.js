import { captureCombat, resolvedCombat, collectCombatCue, collectLifecycleCues, FALL_MS, REMOUNT_MS } from './combatPresentation'

test('combat records clamped loss before terrain, copies dice and no private data', () => {
    const G = { players: [{ position: 0, energy: 3, cards: ['hidden'] }, { position: 1, energy: 2 }],
        atkDices: [6, 3, 1], defDices: [5, 4] }
    const before = captureCombat(...G.players)
    G.players[0].energy = 2
    G.players[1].energy = 0
    const event = resolvedCombat(G, before)
    expect(event).toEqual({ id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 2,
        attackerDice: [6, 3, 1], defenderDice: [5, 4] })
    G.atkDices.length = 0
    expect(event.attackerDice).toEqual([6, 3, 1])
    G.combatVisualEvent = event
    expect(resolvedCombat(G, before).id).toBe(2)
    expect(collectCombatCue({ ...G, combatVisualEvent: undefined }, G).defenderLoss).toBe(2)
    expect(collectCombatCue(G, { ...G })).toBe(null)
})

test('lifecycle follows public fall markers, not energy, and groups simultaneous transitions', () => {
    const before = { turn: 2, players: { 0: { energy: 2, fellOffTheBoard: -1 }, 1: { energy: 1, fellOffTheBoard: -1 },
        2: { energy: 0, fellOffTheBoard: -1 }, 3: { energy: 0, fellOffTheBoard: 1 } } }
    const after = { ...before, players: { 0: { energy: 0, fellOffTheBoard: 2 }, 1: { energy: 0, fellOffTheBoard: 2 },
        2: before.players[2], 3: { energy: 1, fellOffTheBoard: -1 } } }
    const cues = collectLifecycleCues(before, after, 8)
    expect(cues.map(c => [c.kind, c.durationMs])).toEqual([['fall', FALL_MS], ['recover', REMOUNT_MS]])
    expect(cues[0].riders.map(r => r.playerId)).toEqual([0, 1])
    expect(cues[1].riders).toEqual([{ playerId: 3, amount: 1 }])
    expect(collectLifecycleCues(after, { ...after })).toEqual([])
})
