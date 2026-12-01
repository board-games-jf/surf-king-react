import { createLocalSession } from './createLocalSession'

const game = {
    name: 'session-boundary-test',
    setup: () => ({ count: 0, players: { 0: {}, 1: {} }, order: [0, 1] }),
    moves: { increment: G => { G.count += 1 } },
}

test('local session guards bot and stale commands and restores local history', () => {
    const session = createLocalSession({ gameDefinition: game, numPlayers: 2 })
    session.start()
    const initial = session.getSnapshot()
    const controllers = ['human', 'easy']
    expect(session.viewerSeat(initial, controllers)).toBe(0)
    session.movesFor(initial, ['easy', 'human'], false).increment()
    expect(session.getSnapshot()).toBe(initial)
    session.movesFor(initial, controllers, true).increment()
    expect(session.getSnapshot()).toBe(initial)
    const moves = session.movesFor(initial, controllers, false)
    moves.increment()
    expect(session.getSnapshot().G.count).toBe(1)
    moves.increment()
    expect(session.getSnapshot().G.count).toBe(1)
    session.restore(initial)
    expect(session.getSnapshot().G.count).toBe(0)
    session.stop()
})
