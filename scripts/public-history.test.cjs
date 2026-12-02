const test = require('node:test')
const assert = require('node:assert/strict')
const { publicHistoryPage } = require('../src/server/publicHistory.cjs')

test('public history pages are chronological, bounded, and stable under append', () => {
    const ledger = Array.from({ length: 123 }, (_, i) => ({
        revision: (i + 1) * 2, seat: i % 3, type: 'useCard', args: [1], commandId: 'private', seed: 'private',
    }))
    const latest = publicHistoryPage(ledger, null, 3)
    assert.equal(latest.events.length, 50)
    assert.equal(latest.nextBeforeRevision, 148)
    assert.deepEqual(latest.events[0], { revision: 148, seat: 1, type: 'useCard' })
    assert.ok(!JSON.stringify(latest).includes('private'))
    ledger.push({ revision: 248, seat: 0, type: 'pass' })
    const older = publicHistoryPage(ledger, latest.nextBeforeRevision, 3)
    assert.equal(older.events.length, 50)
    assert.equal(older.events.at(-1).revision, 146)
    const first = publicHistoryPage(ledger, older.nextBeforeRevision, 3)
    assert.equal(first.events.length, 23)
    assert.equal(first.nextBeforeRevision, null)
    assert.deepEqual([...first.events, ...older.events, ...latest.events].map(event => event.revision),
        ledger.slice(0, -1).map(event => event.revision))
    latest.events[0].type = 'pass'
    assert.equal(ledger[73].type, 'useCard')
})

test('history rejects malformed cursor and unknown public action identities', () => {
    for (const cursor of [undefined, -1, 0, '5', 1.5, Infinity]) {
        assert.throws(() => publicHistoryPage([], cursor, 2), { roomCode: 'INVALID_REQUEST' })
    }
    assert.deepEqual(publicHistoryPage([], null, 2), { events: [], nextBeforeRevision: null })
    assert.throws(() => publicHistoryPage([{ revision: 1, seat: 0, type: 'secret' }], null, 2), { roomCode: 'INVALID_CHECKPOINT' })
    assert.throws(() => publicHistoryPage([{ revision: 1, seat: 2, type: 'pass' }], null, 2), { roomCode: 'INVALID_CHECKPOINT' })
})
