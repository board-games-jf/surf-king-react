import { getCardRailState, getRoundHudProgress, getPlayerHudStatus, getTurnPositionLabel } from './r1HudState'
test('confirmed card use is scoped to current player and turn, never inferred from phase', () => {
    const G = { turn: 3, completedInRound: 1, currentMove: 'maneuver' }
    const ctx = { currentPlayer: '2' }
    expect(getCardRailState(G, ctx, false)).toBe('unavailable')
    expect(getCardRailState(G, ctx, true)).toBe('available')
    G.cardVisualEvent = { playerId: 2, round: 3, turnSlot: 1 }
    expect(getCardRailState(G, ctx, false)).toBe('used')
    expect(getCardRailState({ ...G, turn: 4 }, ctx, false)).toBe('unavailable')
    expect(getCardRailState({ ...G, completedInRound: 2 }, ctx, false)).toBe('unavailable')
    expect(getCardRailState(G, { currentPlayer: '1' }, false)).toBe('unavailable')
    expect(getCardRailState({ ...G, cardVisualEvent: { playerId: 2 } }, ctx, false)).toBe('unavailable')
})
test('round progress is based on order slots rather than player IDs', () => {
    expect(getRoundHudProgress([{id: 2, status: 'played'}, {id: 0, status: 'now'}, {id: 1, status: 'next'}])).toEqual({completed: 1, current: 2, total: 3})
})

test('only the immediate upcoming round slot is Up next', () => {
    const order = ['played', 'now', 'next', 'next'].map(status => ({ status }))
    expect(order.map((_, slot) => getPlayerHudStatus(order, slot))).toEqual(['played', 'now', 'upNext', 'next'])
    const last = ['played', 'played', 'now'].map(status => ({ status }))
    expect(last.map((_, slot) => getPlayerHudStatus(last, slot))).toEqual(['played', 'played', 'now'])
    const ended = ['played', 'next', 'next'].map(status => ({ status }))
    expect(ended.map((_, slot) => getPlayerHudStatus(ended, slot))).toEqual(['played', 'next', 'next'])
})
test('turn position labels are one-based slots, not player IDs', () => {
    expect(Array.from({ length: 7 }, (_, slot) => getTurnPositionLabel(slot))).toEqual(['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'])
})
