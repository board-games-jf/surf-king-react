/** @jest-environment node */
import { createOnlineMatch, supportsOnlineMatch, restoreOnlineMatch } from './createOnlineMatch'
import { projectR1Gameplay } from './r1OnlineContract'
import { setupAdaptiveR1 } from '../game/r1/SurfKingR1'
import { onlinePresentation } from '../components/MatchSession/createOnlineSession'
import { r1DecisionView } from '../game/bots/controllers'
import { chooseR1BotAction } from '../game/bots/r1Policy'

const setup = { ruleset: 'adaptive', positions: 'random', numPlayers: 3, controllers: ['human','human','human'] }
const input = (view, intent, commandId = 'command-000000000001') => ({
    matchId: view.id, protocolVersion: 1, commandId, expectedRevision: view.revision, intent,
})
const reject = (fn, roomCode) => expect(fn).toThrow(expect.objectContaining({ roomCode }))

test('Dynamic Random views are private, stale and wrong-seat commands fail, receipts deduplicate', () => {
    const commits = []
    const match = createOnlineMatch({ setup, id: 'match', seed: 'random-test-seed', commit: record => commits.push(record) })
    const actor = match.view(0).currentPlayer
    const other = (actor + 1) % 3
    const view = match.view(actor)
    const intent = view.legalIntents.find(choice => choice.type === 'quickManeuver')
    const command = input(view, intent)
    expect(view.stage).toBe('gameplay')
    expect(match.view(other).legalIntents).toEqual([])
    expect(view.moveNames).not.toContain('chooseStart')
    expect(view.state.G.players[actor].hand).toEqual(commits[0].state.G.players[actor].cards)
    expect(view.state.G.players[other].hand).toBeUndefined()
    expect(view.state.G.deck).toBeUndefined()
    expect(view.state.G.dynamicDeckVersion).toBe(3)
    expect(view.state.G.deckCount + Object.values(view.state.G.players).reduce((sum, player) => sum + player.handCount, 0)).toBe(52)
    expect(onlinePresentation(view).G.dynamicDeckVersion).toBe(3)
    expect(restoreOnlineMatch(match.checkpoint()).view(actor).state.G.dynamicDeckVersion).toBe(3)
    expect(JSON.stringify(view)).not.toContain('random-test-seed')
    expect(JSON.stringify(view)).not.toMatch(/"deck"|"cards"|"plugins"|"log"|"subject"/)
    reject(() => match.submit(other, command), 'FORBIDDEN')
    reject(() => match.submit(actor, input(view, { type: 'chooseStart', args: [1] })), 'INVALID_ACTION')
    reject(() => match.submit(actor, { ...command, expectedRevision: 999 }), 'STALE_REVISION')
    reject(() => match.submit(actor, { ...command, protocolVersion: 2 }), 'INVALID_ACTION')
    expect(commits).toHaveLength(1)
    const accepted = match.submit(actor, command)
    expect(accepted.revision).toBeGreaterThan(view.revision)
    expect(match.view(other).revision).toBe(accepted.revision)
    expect(match.submit(actor, command)).toEqual(accepted)
    reject(() => match.submit(actor, input(view, { type: 'pass', args: [] })), 'COMMAND_CONFLICT')
    expect(commits).toHaveLength(2)
    expect(commits[1].receipts).toHaveLength(1)
    expect(commits[1].events).toEqual([expect.objectContaining({ revision: accepted.revision, seat: actor, type: 'quickManeuver', round: view.state.G.turn })])
    expect(commits[1].events[0].details).toContainEqual(expect.objectContaining({ kind: 'hex', id: intent.args[0] }))
    const history = match.history(actor, null)
    expect(history).toEqual({ matchId: 'match', revision: accepted.revision,
        events: commits[1].events, nextBeforeRevision: null })
    expect(match.history(other, null)).toEqual(history)
    expect(accepted.visualFrames).toHaveLength(1)
    expect(accepted.visualFrames).toEqual(match.view(other).visualFrames)
    expect(accepted.visualFrames[0]).toEqual(expect.objectContaining({ fromRevision: view.revision, revision: accepted.revision }))
    expect(accepted.visualFrames[0].visual.players[actor].cellPosition).toBe(accepted.state.G.players[actor].cellPosition)
    expect(JSON.stringify(accepted.visualFrames)).not.toMatch(/"hand"|"handCount"|"cards"|"deck"|"seed"|"plugins"|"commandId"|"log"/)
    expect(restoreOnlineMatch(match.checkpoint()).view(other).visualFrames).toEqual(accepted.visualFrames)
    expect(match.history(actor, accepted.revision).events).toEqual([])
    expect(restoreOnlineMatch(match.checkpoint()).history(other, null)).toEqual(history)
    reject(() => match.history(9, null), 'FORBIDDEN')
    reject(() => match.history(actor, -1), 'INVALID_REQUEST')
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
    expect(match.history(actor, null).events).toEqual([])
    expect(match.view(actor).visualFrames).toEqual([])
    fail = false
    expect(match.submit(actor, command).revision).toBeGreaterThan(before.revision)
})

test.each([
    ['Dynamic Random', setup],
    ['Dynamic Random Duel', { ...setup, numPlayers: 2, controllers: Array(2).fill('human') }],
    ['Dynamic Random Dominion', { ...setup, numPlayers: 7, controllers: Array(7).fill('human') }],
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
        const event = record.events.at(-1)
        expect(event).toEqual(expect.objectContaining({ revision: accepted.revision, seat, type: intent.type, round: view.state.G.turn }))
        if (intent.type === 'useCard') expect(event.cardName).toBe(view.state.G.players[seat].hand[intent.args[0]].Name)
        if (intent.type === 'dropIn') {
            const combat = record.state.G.combatVisualEvent
            expect(event.details).toContainEqual({ kind: 'dice', attack: combat.attackerDice, defense: combat.defenderDice })
        }
        if (intent.type === 'resolveSwap') expect(event.swapAccepted).toBe(intent.args[0])
        count++
    }
    expect(record.state.G.winner).not.toBeNull()
    expect(record.receipts).toHaveLength(count)
    expect(record.events).toHaveLength(count)
    const frames = match.view(0).visualFrames
    expect(frames).toHaveLength(Math.min(12, count))
    expect(frames.map(f => f.revision)).toEqual(record.events.slice(-12).map(e => e.revision))
    expect(frames).toEqual(restoreOnlineMatch(match.checkpoint()).view(1).visualFrames)
    expect(match.view(0).legalIntents).toEqual([])
    expect(match.view(0).state.G.winner).toBe(record.state.G.winner)
    const publicHistory = match.history(0, null)
    expect(publicHistory).toEqual(match.history(1, null))
    expect(publicHistory).toEqual(restoreOnlineMatch(match.checkpoint()).history(1, null))
    expect(JSON.stringify(publicHistory)).not.toMatch(/"args"|"hand"|"commandId"|"cards"|"deck"|"seed"|"plugins"|"log"/)
}, 30000)

test('Classic, Fixed, Draft and all-bot starts remain explicitly unsupported', () => {
    for (const value of [{ ...setup, controllers: ['easy','medium','hard'] }, { ...setup, controllers: ['human','unknown','human'] }, { ...setup, ruleset: 'legacy' }, { ...setup, ruleset: 'R1' }, { ...setup, positions: 'draft' }]) {
        expect(supportsOnlineMatch(value)).toBe(false)
        reject(() => createOnlineMatch({ setup: value, id: 'match', seed: 'test' }), 'MATCH_UNAVAILABLE')
    }
})


test.each([
    ['solo Easy', ['human', 'easy']],
    ['solo Medium', ['human', 'medium']],
    ['solo Hard', ['human', 'hard']],
    ['mixed difficulties', ['human', 'easy', 'human', 'medium', 'hard']],
])('%s: real bot policy progresses through the same authoritative match', (label, controllers) => {
    const queue = []
    let record
    const config = { ...setup, numPlayers: controllers.length, controllers }
    const match = createOnlineMatch({
        setup: config, id: 'bots', seed: 'online-bots-' + label,
        commit: next => { record = next },
        schedule: callback => { queue.push(callback) },
    })
    expect(supportsOnlineMatch(config)).toBe(true)
    match.startBots()
    match.startBots()
    let steps = 0, botSteps = 0
    while (record.state.G.winner == null && steps < 1000) {
        const seat = Number(record.state.ctx.currentPlayer)
        const revision = record.state._stateID
        if (controllers[seat] === 'human') {
            expect(queue).toHaveLength(0)
            const view = match.view(seat)
            const presentation = onlinePresentation(view)
            const policy = r1DecisionView(presentation.G, presentation.ctx)
            const chosen = chooseR1BotAction(policy.G, policy.ctx, 'hard')
            expect(chosen).not.toBeNull()
            match.submit(seat, input(view, { type: chosen.move, args: chosen.args }, 'human-test-' + String(steps).padStart(8, '0')))
        } else {
            const spectator = match.view(0)
            expect(spectator.legalIntents).toEqual([])
            expect(spectator.state.G.players[seat].hand).toBeUndefined()
            expect(spectator.botStatus).toBe('thinking')
            reject(() => match.view(seat), 'FORBIDDEN')
            reject(() => match.submit(seat, input(spectator, { type: 'pass', args: [] })), 'FORBIDDEN')
            expect(queue).toHaveLength(1)
            const callback = queue.shift()
            callback()
            const committed = record.state._stateID
            callback() // A stale timer must never execute twice.
            expect(record.state._stateID).toBe(committed)
            botSteps++
        }
        expect(record.state._stateID).toBeGreaterThan(revision)
        steps++
    }
    expect(botSteps).toBeGreaterThan(0)
    expect(record.state.G.winner).not.toBeNull()
    expect(queue).toHaveLength(0)
    expect(match.view(0).botStatus).toBeNull()
    expect(record.receipts).toHaveLength(steps)
    expect(record.receipts.filter(r => r.commandId.startsWith('server-bot-'))).toHaveLength(botSteps)
}, 30000)

test('bot scheduler failure pauses without committing another action', () => {
    let record
    const config = { ...setup, numPlayers: 2, controllers: ['human','easy'] }
    const match = createOnlineMatch({
        setup: config, id: 'bots', seed: 'bot-failure',
        commit: next => { record = next },
        schedule: () => { throw Error('unavailable') },
    })
    match.startBots()
    if (record.state.ctx.currentPlayer === '0') {
        const view = match.view(0)
        match.submit(0, input(view, view.legalIntents.find(choice => choice.type === 'quickManeuver')))
    }
    const revision = record.state._stateID
    expect(match.view(0).botStatus).toBe('paused')
    expect(match.view(0).legalIntents).toEqual([])
    match.startBots()
    expect(record.state._stateID).toBe(revision)
})


test('restart preserves private engine state, RNG and actor-keyed receipts', () => {
    const original = createOnlineMatch({ setup, id: 'restart-test', seed: 'restart-test-seed' })
    const actor = original.view(0).currentPlayer
    const before = original.view(actor)
    const intent = before.legalIntents.find(choice => choice.type === 'quickManeuver')
    const command = input(before, intent)
    const accepted = original.submit(actor, command)
    const checkpoint = JSON.parse(JSON.stringify(original.checkpoint()))
    const restored = restoreOnlineMatch(checkpoint)
    for (let seat = 0; seat < setup.numPlayers; seat++) {
        expect(restored.view(seat)).toEqual(original.view(seat))
    }
    expect(restored.submit(actor, command)).toEqual(accepted)
    const nextActor = accepted.currentPlayer
    const next = original.view(nextActor)
    const nextCommand = input(next, next.legalIntents.find(choice => choice.type === 'quickManeuver'), 'restart-command-00001')
    expect(restored.submit(nextActor, nextCommand)).toEqual(original.submit(nextActor, nextCommand))
    expect(restored.checkpoint()).toEqual(original.checkpoint())
    reject(() => restoreOnlineMatch({ ...checkpoint, schemaVersion: 999 }), 'INVALID_CHECKPOINT')
    reject(() => restoreOnlineMatch({ ...checkpoint, rulesVersion: 'incompatible' }), 'INVALID_CHECKPOINT')
    const invalid = JSON.parse(JSON.stringify(checkpoint))
    delete invalid.record.state.plugins.random
    reject(() => restoreOnlineMatch(invalid), 'INVALID_CHECKPOINT')
    const corrupted = JSON.parse(JSON.stringify(checkpoint))
    corrupted.record.receipts = []
    reject(() => restoreOnlineMatch(corrupted), 'INVALID_CHECKPOINT')
})

test('restored bot work advances the same revision once and invalidates the stopped instance ticket', () => {
    const config = { ...setup, numPlayers: 2, controllers: ['human','hard'] }
    const originalQueue = []
    const original = createOnlineMatch({ setup: config, id: 'restart-bot', seed: 'restart-bot-seed',
        schedule: callback => { originalQueue.push(callback) } })
    original.startBots()
    const before = original.view(0)
    if (before.currentPlayer === 0) original.submit(0, input(before, before.legalIntents.find(choice => choice.type === 'quickManeuver')))
    expect(originalQueue).toHaveLength(1)
    const saved = original.checkpoint()
    original.stopBots()
    originalQueue.shift()()
    expect(original.checkpoint()).toEqual(saved)
    const restoredQueue = []
    const restored = restoreOnlineMatch(saved, { schedule: callback => { restoredQueue.push(callback) } })
    expect(restored.view(0)).toEqual(original.view(0))
    restored.startBots()
    restored.startBots()
    expect(restoredQueue).toHaveLength(1)
    const ticket = restoredQueue.shift()
    ticket()
    const after = restored.checkpoint()
    expect(after.record.state._stateID).toBeGreaterThan(saved.record.state._stateID)
    ticket()
    expect(restored.checkpoint()).toEqual(after)
    restored.stopBots()
})

test.each([2, 3, 4, 5, 6, 7])('online Dynamic Random exposes the same narrow mask (%i)', numPlayers => {
    let record
    const match = createOnlineMatch({ setup: { ...setup, numPlayers, controllers: Array(numPlayers).fill('human') },
        id: 'narrow', seed: 'narrow-' + numPlayers, commit: next => { record = next } })
    const actor = match.view(0).currentPlayer
    const view = match.view(actor)
    const G = record.state.G
    expect(G.boardSize).toBe(numPlayers <= 3 ? 22 : numPlayers <= 5 ? 34 : 50)
    expect(view.state.G.activeCellIds).toEqual(G.activeCellIds)
    expect(view.state.G.activeCellIds).toHaveLength(G.boardSize)
    expect(view.state.G.activeCellIds.filter(id => id >= 46 && id <= 48)).toEqual([])
    expect(view.state.G.deck).toBeUndefined()
    const other = (actor + 1) % numPlayers
    expect(view.state.G.players[other].hand).toBeUndefined()
    expect(match.view(other).legalIntents).toEqual([])
    match.stopBots()
})


test.each([[2, 23, 22, 2], [4, 37, 34, 4], [6, 53, 50, 6]])(
    'checkpoint restore preserves old and new finish access (%i players)', (numPlayers, legacySize, narrowSize, cut) => {
        const original = createOnlineMatch({ setup: { ...setup, numPlayers, controllers: Array(numPlayers).fill('human') },
            id: 'restore-topology', seed: 'restore-topology-' + numPlayers })
        const narrow = original.checkpoint()
        const actor = Number(narrow.record.state.ctx.currentPlayer)
        narrow.record.state.G.players[actor].cellPosition = 43
        const legacy = JSON.parse(JSON.stringify(narrow))
        // Restore a constructed trusted fixture with the old canonical mask.
        // Row 13 was the only difference from the new setup.
        const removed = cut === 2 ? [47] : [46, 47, 48]
        legacy.record.state.G.boardSize = legacySize
        legacy.record.state.G.activeCellIds = [...narrow.record.state.G.activeCellIds, ...removed].sort((a, b) => a - b)
        const restoredOld = restoreOnlineMatch(legacy)
        const restoredNew = restoreOnlineMatch(narrow)
        expect(restoredOld.view(actor).state.G.activeCellIds).toHaveLength(legacySize)
        expect(restoredNew.view(actor).state.G.activeCellIds).toHaveLength(narrowSize)
        const toRemoved = choice => choice.type === 'quickManeuver' && choice.args[0] === 47
        expect(restoredOld.view(actor).legalIntents.some(toRemoved)).toBe(true)
        expect(restoredNew.view(actor).legalIntents.some(toRemoved)).toBe(false)
        expect(restoredOld.checkpoint()).toEqual(legacy)
        expect(restoredNew.checkpoint()).toEqual(narrow)
        const beach = choice => choice.type === 'quickManeuver' && choice.args[0] === 50
        for (const match of [restoredOld, restoredNew]) {
            const view = match.view(actor)
            expect(view.legalIntents.some(beach)).toBe(true)
            match.submit(actor, input(view, view.legalIntents.find(beach)))
            expect(match.checkpoint().record.state.G.winner).toBe(actor)
        }
    })

test.each(['kept', 'swapped', undefined])('conquest outcome %s is public without exposing private state', conquestOutcome => {
    const ctx = {numPlayers:3,currentPlayer:'0',random:{Number:()=>0,Shuffle:xs=>xs.slice()}}
    const G = setupAdaptiveR1(ctx)
    G.dropResult = {id:1,attackerId:0,defenderId:1,attackerLoss:0,defenderLoss:1,
        ...(conquestOutcome ? {conquestOutcome} : {}), privateMarker:'not public'}
    const expected = {id:1,attackerId:0,defenderId:1,attackerLoss:0,defenderLoss:1,
        ...(conquestOutcome ? {conquestOutcome} : {})}
    for (const seat of [0,1,2]) {
        const view = projectR1Gameplay({G,ctx},seat)
        expect(view.G.dropResult).toEqual(expected)
        expect(view.G.players[(seat+1)%3].hand).toBeUndefined()
        expect(view.G.deck).toBeUndefined()
    }
})
