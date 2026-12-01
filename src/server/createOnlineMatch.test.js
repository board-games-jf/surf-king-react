/** @jest-environment node */
import { createOnlineMatch, supportsOnlineMatch } from './createOnlineMatch'
import { onlinePresentation } from '../components/MatchSession/createOnlineSession'
import { r1DecisionView } from '../game/bots/controllers'
import { chooseR1BotAction } from '../game/bots/r1Policy'

const setup = { ruleset: 'adaptive', positions: 'draft', numPlayers: 3, controllers: ['human','human','human'] }
const input = (view, intent, commandId = 'command-000000000001') => ({
    matchId: view.id, protocolVersion: 1, commandId, expectedRevision: view.revision, intent,
})
const reject = (fn, roomCode) => expect(fn).toThrow(expect.objectContaining({ roomCode }))

test('draft views are private, stale and wrong-seat commands fail, receipts deduplicate', () => {
    const commits = []
    const match = createOnlineMatch({ setup, id: 'match', seed: 'draft-test-seed', commit: record => commits.push(record) })
    const actor = match.view(0).currentPlayer
    const other = (actor + 1) % 3
    const view = match.view(actor)
    const intent = view.legalIntents[0]
    const command = input(view, intent)
    expect(match.view(other).legalIntents).toEqual([])
    expect(view.moveNames).toEqual(['chooseStart'])
    expect(Object.keys(view.state.G).sort()).toEqual(['activeCellIds','cells','draft','order','players'])
    expect(JSON.stringify(view)).not.toContain('draft-test-seed')
    expect(JSON.stringify(view)).not.toMatch(/"deck"|"cards"|"plugins"|"log"|"subject"/)
    reject(() => match.submit(other, command), 'FORBIDDEN')
    reject(() => match.submit(actor, input(view, { type: 'chooseStart', args: [-1] })), 'INVALID_ACTION')
    reject(() => match.submit(actor, { ...command, expectedRevision: 999 }), 'STALE_REVISION')
    reject(() => match.submit(actor, { ...command, protocolVersion: 2 }), 'INVALID_ACTION')
    expect(commits).toHaveLength(1)
    const accepted = match.submit(actor, command)
    expect(accepted.revision).toBeGreaterThan(view.revision)
    expect(match.view(other).revision).toBe(accepted.revision)
    expect(match.submit(actor, command)).toEqual(accepted)
    reject(() => match.submit(actor, input(view, view.legalIntents[1])), 'COMMAND_CONFLICT')
    expect(commits).toHaveLength(2)
    const next = match.view(accepted.currentPlayer)
    const complete = match.submit(next.viewerSeat, input(next, next.legalIntents[0], 'command-000000000002'))
    expect(complete.stage).toBe('gameplay')
    expect(complete.state.G.players[next.viewerSeat].hand).toEqual(commits[2].state.G.players[next.viewerSeat].cards)
    expect(complete.state.G.players[other === next.viewerSeat ? actor : other].hand).toBeUndefined()
    expect(commits[2].state.G.draft).toBeNull()
    expect(commits[2].receipts).toHaveLength(2)
    expect(commits[2].events).toEqual([
        { revision: accepted.revision, seat: actor, type: 'chooseStart' },
        { revision: complete.revision, seat: next.viewerSeat, type: 'chooseStart' },
    ])
})

test('commit failure retains the old revision and permits original command retry', () => {
    let fail = false
    const match = createOnlineMatch({ setup, id: 'match', seed: 'test', commit: () => { if (fail) throw Error('commit failed') } })
    const actor = match.view(0).currentPlayer
    const before = match.view(actor)
    const command = input(before, before.legalIntents[0])
    fail = true
    expect(() => match.submit(actor, command)).toThrow('commit failed')
    expect(match.view(actor)).toEqual(before)
    fail = false
    expect(match.submit(actor, command).revision).toBeGreaterThan(before.revision)
})

test.each([
    ['Fixed Board', { ...setup, ruleset: 'R1', positions: 'random' }],
    ['Dynamic Random', { ...setup, positions: 'random' }],
    ['Dynamic Draft', setup],
])('%s: full match with independently scoped human-seat commands', (label, config) => {
    let record
    const match = createOnlineMatch({ setup: config, id: 'match', seed: 'phase-d-' + label, commit: next => { record = next } })
    let count = 0
    while (record.state.G.winner == null && count < 700) {
        const seat = Number(record.state.ctx.currentPlayer)
        const view = match.view(seat)
        const other = (seat + 1) % config.numPlayers
        const remote = match.view(other)
        expect(remote.legalIntents).toEqual([])
        let intent
        if (view.stage === 'draft') intent = view.legalIntents[0]
        else {
            expect(view.state.G.players[seat].hand).toEqual(record.state.G.players[seat].cards)
            expect(remote.state.G.players[seat].hand).toBeUndefined()
            expect(remote.state.G.players[seat].handCount).toBe(record.state.G.players[seat].cards.length)
            expect(remote.state.G.deck).toBeUndefined()
            expect(remote.state.G.deckCount).toBe(record.state.G.deck.length)
            expect(remote.state.G.discardedCards.every(card => !Object.hasOwn(card, 'id'))).toBe(true)
            expect(JSON.stringify(remote)).not.toMatch(/"plugins"|"prngstate"|"seed"|"log"|"subject"/)
            const presentation = onlinePresentation(view)
            const policy = r1DecisionView(presentation.G, presentation.ctx)
            const chosen = chooseR1BotAction(policy.G, policy.ctx, 'hard')
            expect(chosen).not.toBeNull()
            intent = { type: chosen.move, args: chosen.args }
            expect(view.legalIntents).toContainEqual(intent)
        }
        const accepted = match.submit(seat, input(view, intent, 'test-command-' + String(count).padStart(6, '0')))
        expect(accepted.revision).toBeGreaterThan(view.revision)
        expect(match.view(other).revision).toBe(accepted.revision)
        count++
    }
    expect(record.state.G.winner).not.toBeNull()
    expect(record.receipts).toHaveLength(count)
    expect(record.events).toHaveLength(count)
    expect(match.view(0).legalIntents).toEqual([])
    expect(match.view(0).state.G.winner).toBe(record.state.G.winner)
}, 30000)

test('Classic and bot starts remain explicitly unsupported', () => {
    for (const value of [{ ...setup, controllers: ['human','easy','human'] }, { ...setup, ruleset: 'legacy' }]) {
        expect(supportsOnlineMatch(value)).toBe(false)
        reject(() => createOnlineMatch({ setup: value, id: 'match', seed: 'test' }), 'MATCH_UNAVAILABLE')
    }
})
