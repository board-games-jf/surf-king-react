/** @jest-environment node */
import { createDraftMatch, supportsDraftMatch } from './createDraftMatch'

const setup = { ruleset: 'adaptive', positions: 'draft', numPlayers: 3, controllers: ['human','human','human'] }
const input = (view, target, commandId = 'command-000000000001') => ({
    matchId: view.id, commandId, expectedRevision: view.revision,
    intent: { type: 'chooseStart', args: [target] },
})
const reject = (fn, roomCode) => expect(fn).toThrow(expect.objectContaining({ roomCode }))

test('real server draft engine projects only public placement, commits and deduplicates commands', () => {
    const commits = []
    const match = createDraftMatch({ setup, id: 'match', seed: 'draft-test-seed', commit: record => commits.push(record) })
    const initial = match.view(0)
    const actor = initial.currentPlayer
    const other = (actor + 1) % 3
    const view = match.view(actor)
    const target = view.state.G.draft.available[0]
    const command = input(view, target)
    expect(match.view(other).moveNames).toEqual([])
    expect(view.moveNames).toEqual(['chooseStart'])
    expect(Object.keys(view.state.G).sort()).toEqual(['activeCellIds','cells','draft','order','players'])
    expect(Object.values(view.state.G.players).every(p => Object.keys(p).sort().join(',') === 'cellPosition,position')).toBe(true)
    expect(JSON.stringify(view)).not.toContain('draft-test-seed')
    expect(JSON.stringify(view)).not.toMatch(/"deck"|"cards"|"plugins"|"log"|"subject"/)
    reject(() => match.submit(other, command), 'FORBIDDEN')
    reject(() => match.submit(actor, input(view, -1)), 'INVALID_ACTION')
    reject(() => match.submit(actor, { ...command, expectedRevision: 999 }), 'STALE_REVISION')
    expect(commits).toHaveLength(1)
    const accepted = match.submit(actor, command)
    expect(accepted.revision).toBeGreaterThan(view.revision)
    expect(match.view(other).revision).toBe(accepted.revision)
    expect(match.submit(actor, command)).toEqual(accepted)
    reject(() => match.submit(actor, input(view, view.state.G.draft.available[1])), 'COMMAND_CONFLICT')
    expect(commits).toHaveLength(2)
    const next = match.view(accepted.currentPlayer)
    const complete = match.submit(next.viewerSeat, input(next, next.state.G.draft.available[0], 'command-000000000002'))
    expect(complete.stage).toBe('gameplay-pending')
    expect(complete.state).toBeNull()
    expect(complete.moveNames).toEqual([])
    expect(commits).toHaveLength(3)
    expect(commits[2].state.G.draft).toBeNull()
    expect(commits[2].receipts).toHaveLength(2)
    expect(commits[2].events).toHaveLength(2)
})

test('commit failure retains the old revision and permits original command retry', () => {
    let fail = false
    const match = createDraftMatch({ setup, id: 'match', seed: 'test', commit: () => { if (fail) throw Error('commit failed') } })
    const actor = match.view(0).currentPlayer
    const before = match.view(actor)
    const command = input(before, before.state.G.draft.available[0])
    fail = true
    expect(() => match.submit(actor, command)).toThrow('commit failed')
    expect(match.view(actor)).toEqual(before)
    fail = false
    expect(match.submit(actor, command).revision).toBeGreaterThan(before.revision)
})

test('normal gameplay and bot matches remain explicitly unsupported', () => {
    for (const value of [{ ...setup, positions: 'random' }, { ...setup, controllers: ['human','easy','human'] }, { ...setup, ruleset: 'legacy' }]) {
        expect(supportsDraftMatch(value)).toBe(false)
        reject(() => createDraftMatch({ setup: value, id: 'match', seed: 'test' }), 'MATCH_UNAVAILABLE')
    }
})
