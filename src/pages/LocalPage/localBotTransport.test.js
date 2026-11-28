import { dispatchBotCommand } from './localBotTransport'

test('dispatches only a current command and detects a rejected command', () => {
    const expected = { _stateID: 1, G: { winner: null }, ctx: {} }
    let state = expected
    const move = jest.fn(() => { state = { ...expected, _stateID: 2 } })
    const client = { store: { getState: () => state }, moves: { maneuver: move } }
    expect(dispatchBotCommand(client, expected, { move: 'maneuver', args: [5] })).toBe(true)
    expect(move).toHaveBeenCalledWith(5)
    expect(dispatchBotCommand(client, expected, { move: 'maneuver', args: [6] })).toBe(false)
    state = { ...expected }
    expect(dispatchBotCommand(client, expected, { move: 'maneuver', args: [7] })).toBe(false)
    expect(move).toHaveBeenCalledTimes(1)
    expect(dispatchBotCommand(client, state, { move: 'unknown', args: [] })).toBe(false)
})
