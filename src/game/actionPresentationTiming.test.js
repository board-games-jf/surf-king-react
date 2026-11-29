import { DICE_ROLL_MS, botPresentationDelay } from './actionPresentationTiming'

const state = (energy = 3, cellPosition = 8, extra = {}) => ({ G: { players: { 0: { energy, cellPosition } }, ...extra } })
test('dice, travel, falls and recovery have presentation time without touching rules', () => {
    const previous = state()
    expect(DICE_ROLL_MS).toBe(1500)
    expect(botPresentationDelay(previous, state(3, 15), false)).toBe(1100)
    expect(botPresentationDelay(previous, state(0), false)).toBe(2200)
    expect(botPresentationDelay(previous, state(3, 15, { cycloneTravelEvent: { id: 1 } }), false)).toBe(1850)
    expect(botPresentationDelay(previous, state(0, 15, { cycloneTravelEvent: { id: 1 } }), false)).toBe(3000)
    expect(botPresentationDelay(previous, state(3, 8, { dropResult: { id: 1 } }), false)).toBe(1500)
    expect(botPresentationDelay(previous, state(3, 15), true)).toBe(100)
})
test('persisted events do not delay all later actions', () => {
    const extra = { cycloneTravelEvent: { id: 1 }, dropResult: { id: 2 }, cardVisualEvent: { id: 3 } }
    expect(botPresentationDelay(state(3, 8, extra), state(3, 8, extra), false)).toBe(300)
})
