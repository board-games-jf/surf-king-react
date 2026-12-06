const test = require('node:test')
const assert = require('node:assert/strict')
const { publicHistoryPage, publicEvent } = require('../src/server/publicHistory.cjs')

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

test('rich public outcomes are allowlisted recursively, legacy events remain readable', () => {
    const { publicEvent } = require('../src/server/publicHistory.cjs')
    const event = publicEvent({ revision: 10, seat: 0, type: 'useCard', round: 2, cardName: 'Jumping',
        args: [3, 5], commandId: 'private', details: [
            { kind: 'hex', id: 5, secret: 'private' },
            { kind: 'terrain', name: 'Cyclone', from: 5, to: 6, seed: 'private' },
            { kind: 'energy', delta: -2, subject: 'target', cards: ['private'] },
            { kind: 'fall', text: 'Fell off the board', playerId: 1 },
            { kind: 'dice', attack: [6, 2], defense: [4], hand: 'private' },
            { kind: 'result', text: 'private' }, { kind: 'player', playerId: 9 },
        ] }, 2)
    assert.equal(event.cardName, 'Jumping')
    assert.equal(event.round, 2)
    assert.equal(event.details.length, 5)
    assert.deepEqual(event.details[4], { kind: 'dice', attack: [6, 2], defense: [4] })
    assert.ok(!JSON.stringify(event).includes('private'))
    assert.deepEqual(publicEvent({ revision: 1, seat: 0, type: 'pass' }, 2), { revision: 1, seat: 0, type: 'pass' })
    assert.equal(publicEvent({ revision: 2, seat: 0, type: 'useCard', cardName: 'private' }, 2).cardName, undefined)
})


test('public history retains played Coconut name and excludes hidden card identity', () => {
    assert.deepEqual(publicEvent({ revision: 1, seat: 0, type: 'useCard', cardName: 'Coconut', cardId: 67 }, 2),
        { revision: 1, seat: 0, type: 'useCard', cardName: 'Coconut' })
})

test('recorded combat losses are public bounded integers and never leak nested metadata', () => {
    const detail={kind:'dice',attack:[6,2],defense:[5,3],attackerLoss:1,defenderLoss:1,secret:'private'}
    const event=details=>publicEvent({revision:11,seat:0,type:'dropIn',details},2)
    assert.deepEqual(event([detail]).details,[{kind:'dice',attack:[6,2],defense:[5,3],attackerLoss:1,defenderLoss:1}])
    for(const bad of [-1,3,'1',null,{}]) {
        assert.deepEqual(event([{...detail,attackerLoss:bad}]).details,[{kind:'dice',attack:[6,2],defense:[5,3]}])
    }
})
