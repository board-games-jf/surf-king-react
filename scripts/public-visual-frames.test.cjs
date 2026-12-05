const test = require('node:test')
const assert = require('node:assert/strict')
const { appendVisualFrame, readVisualWindow, WINDOW } = require('../src/server/publicVisualFrames.cjs')

const G = {
    ruleset: 'R1', turn: 1, winner: null, winnerReason: null, activeCellIds: [1, 2, 3],
    cells: Array.from({ length: 53 }, (_, id) => ({ obstacle: id === 2 ? { Name: 'Cyclone', id: 'secret' } : null })),
    players: { 0: { position: 0, cellPosition: 1, energy: 2, fellOffTheBoard: -1,
        activeCard: [{ Name: 'Amulet', id: 'secret' }], hand: ['secret'] },
        1: { position: 1, cellPosition: 3, energy: 2, fellOffTheBoard: -1, activeCard: [] } },
    cardVisualEvent: { id: 1, name: 'Jumping', playerId: 0, origin: 1, to: 2, amount: 0, secret: 'secret' },
    deck: ['secret'], plugins: { secret: true },
}

test('bounded frame window preserves real predecessor links and strips private nested data', () => {
    let frames = []
    for (let i = 0; i < 20; i++) frames = appendVisualFrame(frames, i * 2, (i + 1) * 2, G, 2)
    assert.equal(frames.length, WINDOW)
    assert.equal(frames[0].fromRevision, 16)
    assert.equal(frames.at(-1).revision, 40)
    assert.deepEqual(readVisualWindow(frames, 2, 40), frames)
    assert.deepEqual(readVisualWindow(undefined, 2, 40), [])
    assert.doesNotMatch(JSON.stringify(frames), /secret|"hand"|"deck"|"plugins"|"cards"/)
    assert.deepEqual(frames[0].visual.players[0].activeCard, [{ Name: 'Amulet' }])
    assert.equal(frames[0].visual.cells[2].obstacle.Name, 'Cyclone')
    assert.throws(() => readVisualWindow(frames, 2, 41), { roomCode: 'INVALID_CHECKPOINT' })
    assert.throws(() => readVisualWindow(frames.filter((_, i) => i !== 2), 2, 40), { roomCode: 'INVALID_CHECKPOINT' })
    assert.throws(() => appendVisualFrame([], 1, 2, { ...G, cardVisualEvent: { ...G.cardVisualEvent, name: 'secret' } }, 2),
        { roomCode: 'INVALID_CHECKPOINT' })
})


test('played Coconut is a public card event without a private card identity', () => {
    const source = { ...G, cardVisualEvent: { id: 2, name: 'Coconut', playerId: 0, origin: 1, discarded: false, privateId: 'secret' } }
    const frames = appendVisualFrame([], 0, 1, source, 2)
    assert.equal(frames[0].visual.cardVisualEvent.name, 'Coconut')
    assert.equal(frames[0].visual.cardVisualEvent.privateId, undefined)
    assert.deepEqual(readVisualWindow(frames, 2, 1), frames)
})
