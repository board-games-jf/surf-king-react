import { stampCueQueue, catchUpCueQueue } from './cueQueueClock'
import { isR1CycloneResolving, collectTerrainCues, createTerrainPlayback, updateTerrainPlayback, actionPresentationPlan,
    advanceTerrainPlayback, projectTerrainSnapshot, terrainPresentationDuration,
    TERRAIN_MOVE_MS, CYCLONE_TRAVEL_MS, TERRAIN_GAIN_MS, TERRAIN_LOSS_MS } from './terrainPresentation'

const players = (a = 8, b = 9) => ({ 0: { cellPosition: a }, 1: { cellPosition: b } })
const classic = (extra = {}) => ({ turn: 2, players: players(), ...extra })
const route = (id, playerId, via, to) => ({ id, playerId, source: 'Cyclone', via, to })
const energy = (id, playerId, source, amount, to, direction = 'loss') => ({ id, playerId, source, amount, to, direction })
const snapshot = { players: [{ id: '0', cellId: 29, fallen: true }, { id: '1', cellId: 36, fallen: false }] }

test('Classic queues every actual redirect and terrain consequence across riders', () => {
    const before = classic()
    const after = classic({ players: players(29, 36), classicTerrainSequence: 5, classicTerrainEvents: [
        route(1, 0, 15, 22), route(2, 0, 22, 29), energy(3, 0, 'Shark', 2, 29),
        route(4, 1, 16, 36), energy(5, 1, 'Island', 1, 36, 'gain')
    ] })
    const cues = collectTerrainCues(before, after)
    expect(cues.map(c => c.key)).toEqual(['classic:1', 'classic:2', 'classic:3', 'classic:4', 'classic:5'])
    expect(cues.slice(0, 2).map(c => [c.from, c.via, c.to])).toEqual([[8, 15, 22], [22, 22, 29]])
    expect(terrainPresentationDuration(before, after)).toBe(3 * CYCLONE_TRAVEL_MS + TERRAIN_LOSS_MS + TERRAIN_GAIN_MS)
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(projectTerrainSnapshot(snapshot, playback).players.map(p => [p.cellId, p.fallen])).toEqual([[22, false], [9, false]])
    playback = advanceTerrainPlayback(playback, 'classic:1')
    expect(projectTerrainSnapshot(snapshot, playback).players.map(p => [p.cellId, p.fallen])).toEqual([[29, true], [9, false]])
    playback = advanceTerrainPlayback(playback, 'classic:2')
    expect(projectTerrainSnapshot(snapshot, playback).terrainCue.source).toBe('Shark')
    playback = advanceTerrainPlayback(playback, 'classic:3')
    expect(projectTerrainSnapshot(snapshot, playback).players.map(p => p.cellId)).toEqual([29, 36])
    expect(projectTerrainSnapshot(snapshot, playback, true).players).toBe(snapshot.players)
    expect(snapshot.players[0].cellId).toBe(29)
    expect(collectTerrainCues(after, { ...after })).toEqual([])
})

test.each([false, true])('R1 projects route before actual energy, with independent IDs (adaptive=%s)', adaptive => {
    const before = { ruleset: 'R1', turn: 1, players: players(),
        ...(adaptive ? { activeCellIds: [8, 9, 15, 22] } : {}) }
    const after = { ...before, players: players(22, 9),
        cycloneTravelEvent: { id: 2, playerId: 0, from: 8, via: 15, to: 22 },
        terrainEnergyEvent: { id: 1, playerId: 0, source: 'Island', amount: 0, direction: 'gain' } }
    expect(collectTerrainCues(before, after).map(c => [c.kind, c.key])).toEqual([['route', 'r1-route:2'], ['energy', 'r1-energy:1']])
    expect(terrainPresentationDuration(before, after)).toBe(CYCLONE_TRAVEL_MS + TERRAIN_LOSS_MS)
    const next = { ...after, cycloneTravelEvent: { ...after.cycloneTravelEvent, id: 3, to: 52 } }
    if (adaptive) expect(collectTerrainCues(after, next)).toEqual([])
})

test('approach waits before ordinary energy effects; fast mode and timeline resets do not replay', () => {
    const before = classic()
    const after = classic({ players: players(15, 9), classicTerrainSequence: 1,
        classicTerrainEvents: [energy(1, 0, 'Storm', 1, 15)] })
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(playback.queue.map(c => c.kind)).toEqual(['wait', 'energy'])
    expect(terrainPresentationDuration(before, after)).toBe(TERRAIN_MOVE_MS + TERRAIN_LOSS_MS)
    expect(advanceTerrainPlayback(playback, 'stale')).toBe(playback)
    expect(updateTerrainPlayback(playback, after)).toBe(playback)
    const reset = updateTerrainPlayback(playback, after, false, 'fork')
    expect(reset.queue).toEqual([])
    const fast = updateTerrainPlayback(playback, after, true)
    expect(fast.queue).toEqual([])
    expect(updateTerrainPlayback(fast, after).queue).toEqual([])
    expect(updateTerrainPlayback(playback, before).queue).toEqual([])
})

test('new actions append without replaying old visual positions or losing notices', () => {
    const before = classic()
    const after = classic({ players: players(22, 9), classicTerrainSequence: 1, classicTerrainEvents: [route(1, 0, 15, 22)] })
    const newer = classic({ players: players(29, 9), classicTerrainSequence: 2,
        classicTerrainEvents: [energy(2, 0, 'Shark', 1, 29)] })
    const playback = updateTerrainPlayback(updateTerrainPlayback(createTerrainPlayback(before), after), newer)
    expect(playback.stage).toBe(true)
    expect(playback.queue.map(c => c.kind)).toEqual(['route', 'wait', 'energy'])
    expect(projectTerrainSnapshot(snapshot, playback).players[0].cellId).toBe(22)
    expect(projectTerrainSnapshot(snapshot, playback).motions).toEqual([])
    expect(projectTerrainSnapshot(snapshot, playback).cycloneTravelEvent).toBeUndefined()
    const next = advanceTerrainPlayback(playback, 'classic:1')
    expect(projectTerrainSnapshot(snapshot, next, false, 1000).motions[0]).toMatchObject({ from: 22, to: 29, startedAt: 1000 })
})

test('equivalent snapshot updates preserve staging and never append duplicate cues', () => {
    const before = classic()
    const after = classic({ players: players(22, 9), classicTerrainSequence: 1,
        classicTerrainEvents: [route(1, 0, 15, 22)] })
    const initial = updateTerrainPlayback(createTerrainPlayback(before), after)
    const equivalent = updateTerrainPlayback(initial, { ...after, players: players(22, 9) })
    expect(equivalent.stage).toBe(true)
    expect(equivalent.queue).toEqual(initial.queue)
    const moved = updateTerrainPlayback(equivalent, { ...after, players: players(29, 9) })
    expect(moved.stage).toBe(true)
    expect(moved.queue.map(c => c.kind)).toEqual(['route', 'wait'])
    expect(moved.queue[1].motions[0].from).toBe(22)
    expect(moved.queue[1].motions[0].to).toBe(29)
})

test('rejects a mismatched R1 route and retains real zero-gain feedback', () => {
    const before = { ruleset: 'R1', turn: 1, players: players() }
    const after = { ...before, players: players(22, 9),
        cycloneTravelEvent: { id: 1, playerId: 0, from: 7, via: 15, to: 22 },
        terrainEnergyEvent: { id: 1, playerId: 0, source: 'Island', amount: 0, direction: 'gain' } }
    expect(collectTerrainCues(before, after).map(c => c.kind)).toEqual(['energy'])
    expect(collectTerrainCues(after, { ...after })).toEqual([])
})

test('a subsequent route starts immediately instead of waiting for an unrelated card notice', () => {
    const before = { ruleset: 'R1', turn: 2, players: players() }
    const card = { ...before, cardVisualEvent: { id: 1, name: 'Amulet', playerId: 0, origin: 8 } }
    const next = { ...card, players: players(22, 9), cycloneTravelEvent: { id: 1, playerId: 0, from: 8, via: 15, to: 22 } }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), card)
    expect(playback.queue.map(c => c.kind)).toEqual(['card'])
    expect(projectTerrainSnapshot(snapshot, playback).cardVisualEvent.name).toBe('Amulet')
    playback = updateTerrainPlayback(playback, next)
    expect(playback.queue.map(c => c.kind)).toEqual(['route'])
    expect(projectTerrainSnapshot(snapshot, playback).cardVisualEvent).toBeUndefined()
    expect(advanceTerrainPlayback(playback, 'card:1')).toBe(playback)
    expect(projectTerrainSnapshot(snapshot, playback).cycloneTravelEvent.to).toBe(22)
    expect(projectTerrainSnapshot(snapshot, playback, true).cycloneTravelEvent).toBeUndefined()
})

test('Classic Tsunami is a card notice followed by each authoritative route and energy consequence', () => {
    const before = classic()
    const after = classic({ players: players(22, 9), classicTerrainSequence: 2,
        cardVisualEvent: { id: 1, name: 'Tsunami', playerId: 1, origin: 9, to: 15, affected: [0], amount: 0 },
        classicTerrainEvents: [route(1, 0, 15, 22), energy(2, 0, 'Shark', 1, 22)] })
    const plan = actionPresentationPlan(before, after)
    expect(plan.map(c => c.kind)).toEqual(['card', 'route', 'energy'])
    expect(plan[0].classic).toBe(true)
    expect(plan[0].hasTerrainRoute).toBe(true)
    expect(plan[0].affected).toEqual([0])
    expect(plan[0].direction).toBe(null)
    expect(actionPresentationPlan(after, { ...after })).toEqual([])
})

test('combat precedes terrain and falling, including simultaneous casualties', () => {
    const before = { ruleset: 'R1', turn: 3, players: {
        0: { cellPosition: 8, energy: 2, fellOffTheBoard: -1 },
        1: { cellPosition: 9, energy: 1, fellOffTheBoard: -1 } } }
    const after = { ...before, players: {
        0: { cellPosition: 22, energy: 0, fellOffTheBoard: 3 },
        1: { cellPosition: 9, energy: 0, fellOffTheBoard: 3 } },
        combatVisualEvent: { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 1 },
        cycloneTravelEvent: { id: 1, playerId: 0, from: 8, via: 15, to: 22 },
        terrainEnergyEvent: { id: 1, playerId: 0, source: 'Shark', amount: 1 } }
    const visual = { players: [{ id: '0', cellId: 22, fallen: true }, { id: '1', cellId: 9, fallen: true }] }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(playback.queue.map(c => c.kind)).toEqual(['combat', 'route', 'energy', 'fall'])
    expect(projectTerrainSnapshot(visual, playback).players.map(p => [p.cellId, p.fallen])).toEqual([[8, false], [9, false]])
    playback = advanceTerrainPlayback(playback, 'combat:1')
    expect(projectTerrainSnapshot(visual, playback).players[0].fallen).toBe(false)
    playback = advanceTerrainPlayback(playback, 'r1-route:1')
    expect(projectTerrainSnapshot(visual, playback).players.map(p => p.fallen)).toEqual([false, false])
    playback = advanceTerrainPlayback(playback, 'r1-energy:1')
    expect(projectTerrainSnapshot(visual, playback).players.map(p => p.fallen)).toEqual([true, true])
    expect(playback.queue[0].riders.map(r => r.playerId)).toEqual([0, 1])
    expect(projectTerrainSnapshot(visual, playback, true).players).toBe(visual.players)
})

test('successive Drop In outcomes remain distinct even with identical dice and a cleared HUD result', () => {
    const before = { ruleset: 'R1', turn: 2, players: players() }
    const event = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 0 }
    const first = { ...before, combatVisualEvent: event, dropResult: null }
    const second = { ...first, combatVisualEvent: { ...event, id: 2 } }
    const playback = updateTerrainPlayback(updateTerrainPlayback(createTerrainPlayback(before), first), second)
    expect(playback.queue.map(c => c.key)).toEqual(['combat:1', 'combat:2'])
    expect(actionPresentationPlan(second, { ...second })).toEqual([])
    expect(updateTerrainPlayback(playback, second, true).queue).toEqual([])
})

test('free recovery and ordinary movement fall are scheduled; history reset clears pending poses', () => {
    const before = classic({ players: { 0: { cellPosition: 8, energy: 1, fellOffTheBoard: -1 } } })
    const fallen = { ...before, players: { 0: { cellPosition: 15, energy: 0, fellOffTheBoard: 2 } } }
    const visual = { players: [{ id: '0', cellId: 15, fallen: true }] }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), fallen)
    expect(playback.queue.map(c => c.kind)).toEqual(['wait', 'fall'])
    expect(projectTerrainSnapshot(visual, playback).players[0].fallen).toBe(false)
    playback = advanceTerrainPlayback(playback, playback.queue[0].key)
    expect(projectTerrainSnapshot(visual, playback).players[0].fallen).toBe(true)
    playback = advanceTerrainPlayback(playback, playback.queue[0].key)
    const recovered = { ...fallen, players: { 0: { cellPosition: 15, energy: 1, fellOffTheBoard: -1 } } }
    playback = updateTerrainPlayback(playback, recovered)
    expect(playback.queue.map(c => c.kind)).toEqual(['recover'])
    expect(projectTerrainSnapshot({ players: [{ id: '0', cellId: 15, fallen: false }] }, playback).players[0].fallen).toBe(false)
    expect(updateTerrainPlayback(playback, recovered, false, 'history').queue).toEqual([])
})

test('Classic and R1 beach victory follows travel and does not replay on a finished snapshot', () => {
    for (const ruleset of [undefined, 'R1']) {
        const at = cellPosition => ({ 0: { position: 0, cellPosition }, 1: { position: 1, cellPosition: 9 } })
        const before = { ruleset, turn: 2, players: at(43), cells: Array(53).fill(null) }
        const after = { ...before, players: at(50), cells: before.cells.slice() }
        if (ruleset === 'R1') after.winner = 0
        else after.cells[50] = { player: { position: 0 } }
        const visual = { players: [{ id: '0', cellId: 50, fallen: false }], winnerPlayerId: '0' }
        let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
        expect(playback.queue.map(c => c.kind)).toEqual(['wait', 'victory'])
        expect(projectTerrainSnapshot(visual, playback).winnerPlayerId).toBeUndefined()
        playback = advanceTerrainPlayback(playback, playback.queue[0].key)
        expect(projectTerrainSnapshot(visual, playback).winnerPlayerId).toBe('0')
        playback = advanceTerrainPlayback(playback, 'victory:0')
        expect(projectTerrainSnapshot(visual, playback).winnerPlayerId).toBe('0')
        expect(updateTerrainPlayback(playback, { ...after }).queue).toEqual([])
        expect(createTerrainPlayback(after).queue).toEqual([])
        expect(updateTerrainPlayback(createTerrainPlayback(before), after, true).queue).toEqual([])
    }
})

test('Dominion reveals only after combat and fall, never invents a beach arrival', () => {
    const before = { ruleset: 'R1', turn: 3, winner: null, players: {
        0: { cellPosition: 8, energy: 2, fellOffTheBoard: -1 },
        1: { cellPosition: 9, energy: 1, fellOffTheBoard: -1 } } }
    const after = { ...before, winner: 0, winnerReason: 'dominion',
        players: { ...before.players, 1: { cellPosition: 9, energy: 0, fellOffTheBoard: 3 } },
        combatVisualEvent: { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 } }
    const visual = { players: [{ id: '0', cellId: 8, fallen: false }, { id: '1', cellId: 9, fallen: true }],
        winnerPlayerId: '0', winnerReason: 'dominion' }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(playback.queue.map(c => c.kind)).toEqual(['combat', 'fall', 'victory'])
    expect(projectTerrainSnapshot(visual, playback, true).winnerPlayerId).toBeUndefined()
    playback = advanceTerrainPlayback(playback, 'combat:1')
    expect(projectTerrainSnapshot(visual, playback).winnerPlayerId).toBeUndefined()
    playback = advanceTerrainPlayback(playback, playback.queue[0].key)
    expect(playback.queue[0].reason).toBe('dominion')
    expect(projectTerrainSnapshot(visual, playback).winnerPlayerId).toBe('0')
    expect(updateTerrainPlayback(playback, before, false, 'rewind').queue).toEqual([])
})

test.each([undefined, 'R1'])('ordinary travel is queued for both editions (%s), with public positions and absolute start', ruleset => {
    const before = { ruleset, turn: 2, players: players() }
    const after = { ...before, players: players(29, 9) }
    const visual = { players: [{ id: '0', cellId: 29, fallen: false }, { id: '1', cellId: 9, fallen: false }] }
    const playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(playback.queue.map(cue => cue.kind)).toEqual(['wait'])
    expect(playback.queue[0].durationMs).toBe(TERRAIN_MOVE_MS)
    const projected = projectTerrainSnapshot(visual, playback, false, 1000)
    expect(projected.players).toEqual(visual.players)
    expect(projected.motions).toEqual([{ playerId: 0, from: 8, to: 29, kind: 'glide', durationMs: TERRAIN_MOVE_MS,
        rendererSpecific: false, key: 'move:1:0', startedAt: 1000 }])
    expect(projectTerrainSnapshot(visual, playback, true, 1000).motions).toEqual([])
    expect(projectTerrainSnapshot(visual, advanceTerrainPlayback(playback, 'move:1')).motions).toEqual([])
    expect(updateTerrainPlayback(playback, before, false, 'history').queue).toEqual([])
    expect(updateTerrainPlayback(createTerrainPlayback(before), after, true).queue).toEqual([])
})

test('chained routes keep only the active authoritative route on the shared playhead', () => {
    const before = classic()
    const after = classic({ players: players(29, 9), classicTerrainSequence: 2,
        classicTerrainEvents: [route(1, 0, 15, 22), route(2, 0, 22, 29)] })
    const visual = { players: [{ id: '0', cellId: 29, fallen: false }] }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    const first = projectTerrainSnapshot(visual, playback, false, 1000)
    expect(first.motions).toEqual([{ key: 'classic:1:0', playerId: 0, kind: 'route',
        from: 8, via: 15, to: 22, durationMs: CYCLONE_TRAVEL_MS, startedAt: 1000 }])
    playback = advanceTerrainPlayback(playback, 'classic:1')
    expect(projectTerrainSnapshot(visual, playback, false, 2750).motions[0]).toMatchObject({ from: 22, via: 22, to: 29, startedAt: 2750 })
    expect(projectTerrainSnapshot(visual, playback, true).motions).toEqual([])
})

test('Jumping projects the same delayed jump motion for both views', () => {
    const before = { ruleset: 'R1', players: players(), turn: 2 }
    const after = { ...before, players: players(29, 9),
        cardVisualEvent: { id: 1, name: 'Jumping', playerId: 0, origin: 8, to: 29 } }
    const playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    const visual = { players: [{ id: '0', cellId: 29, fallen: false }] }
    expect(playback.queue.map(cue => cue.kind)).toEqual(['card'])
    expect(projectTerrainSnapshot(visual, playback).motions[0]).toMatchObject({ rendererSpecific: false, style: 'jump', delayMs: 350, durationMs: 1450 })
})

test('lifecycle is projected only during its active stage and never in reduced motion', () => {
    const before = classic({ players: { 0: { cellPosition: 8, energy: 1, fellOffTheBoard: -1 } } })
    const after = { ...before, players: { 0: { cellPosition: 15, energy: 0, fellOffTheBoard: 2 } } }
    const visual = { players: [{ id: '0', cellId: 15, fallen: true }] }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(projectTerrainSnapshot(visual, playback).lifecycleMotions).toEqual([])
    playback = advanceTerrainPlayback(playback, playback.queue[0].key)
    const projected = projectTerrainSnapshot(visual, playback, false, 1950)
    expect(projected.lifecycleMotions[0]).toMatchObject({ playerId: 0, kind: 'fall', durationMs: 1080, startedAt: 1950 })
    expect(projectTerrainSnapshot(visual, playback, true, 1950).lifecycleMotions).toEqual([])
    expect(projectTerrainSnapshot(visual, advanceTerrainPlayback(playback, playback.queue[0].key)).lifecycleMotions).toEqual([])
})

test('a superseded card notice stays visible but cannot restart a timed visual effect', () => {
    const before = { ruleset: 'R1', turn: 2, players: players() }
    const first = { ...before, cardVisualEvent: { id: 1, name: 'Amulet', playerId: 0 } }
    const second = { ...first, cardVisualEvent: { id: 2, name: 'Sunburn', playerId: 1, targetId: 0, amount: 1 } }
    let playback = updateTerrainPlayback(createTerrainPlayback(before), first)
    expect(projectTerrainSnapshot(snapshot, playback, false, 1000).activeEffect.startedAt).toBe(1000)
    playback = updateTerrainPlayback(playback, second)
    expect(projectTerrainSnapshot(snapshot, playback, false, 1000).terrainCue.name).toBe('Amulet')
    expect(projectTerrainSnapshot(snapshot, playback, false, 1000).activeEffect).toBe(null)
    playback = advanceTerrainPlayback(playback, 'card:1')
    expect(projectTerrainSnapshot(snapshot, playback, false, 5000).activeEffect).toMatchObject({ name: 'Sunburn', startedAt: 5000, amount: 1 })
})

test('R1 queues all segments before the final terrain effect and never repeats stale routes', () => {
    const before = { ruleset: 'R1', turn: 2, players: players() }
    const routes = [{ id: 1, playerId: 0, from: 8, via: 15, to: 22 },
        { id: 2, playerId: 0, from: 22, via: 22, to: 29 }]
    const after = { ...before, players: players(29, 9), cycloneTravelEvents: routes,
        cycloneTravelEvent: routes[1], terrainEnergyEvent: { id: 1, playerId: 0, source: 'Shark', amount: 2 } }
    expect(collectTerrainCues(before, after).map(c => c.key)).toEqual(['r1-route:1', 'r1-route:2', 'r1-energy:1'])
    expect(collectTerrainCues(after, { ...after })).toEqual([])
    expect(collectTerrainCues(before, { ...after, players: players(36, 9) }).map(c => c.kind)).toEqual(['energy'])
    let playback = updateTerrainPlayback(createTerrainPlayback(before), after)
    expect(isR1CycloneResolving(playback)).toBe(true)
    expect(projectTerrainSnapshot(snapshot, playback).players[0].cellId).toBe(22)
    playback = advanceTerrainPlayback(playback, 'r1-route:1')
    expect(isR1CycloneResolving(playback)).toBe(true)
    expect(projectTerrainSnapshot(snapshot, playback).motions[0]).toMatchObject({ from: 22, via: 22, to: 29 })
    playback = advanceTerrainPlayback(playback, 'r1-route:2')
    expect(isR1CycloneResolving(playback)).toBe(false)
})

test.each([undefined, 'R1'])('accepted movement replaces an unrelated card or energy notice (%s)', ruleset => {
    const start = { ruleset, turn: 2, players: players() }
    const card = { ...start, cardVisualEvent: { id: 1, name: 'Amulet', playerId: 0 } }
    const moved = { ...card, players: players(15, 9) }
    const visual = { players: [{ id: '0', cellId: 15, fallen: false }, { id: '1', cellId: 9, fallen: false }] }
    const old = stampCueQueue(null, updateTerrainPlayback(createTerrainPlayback(start), card), 1000)
    const next = stampCueQueue(old, updateTerrainPlayback(old, moved), 1100)
    expect(next.queue.map(c => c.kind)).toEqual(['wait'])
    expect(next.cueStartedAt).toBe(1100)
    expect(projectTerrainSnapshot(visual, next, false, 1100).motions[0]).toMatchObject({ from: 8, to: 15, durationMs: 600, startedAt: 1100 })
    expect(catchUpCueQueue(next, old.queue[0], 1000, 5000, c => c.durationMs)).toBe(next)
})

test.each([false, true])('Surf Current steps start on acceptance and overlap the original effect (adaptive=%s)', adaptive => {
    const start = { ruleset: 'R1', turn: 2, players: players(),
        ...(adaptive ? { activeCellIds: [8, 9, 15, 22] } : {}) }
    const card = { ...start, currentMove: 'current_first', cardVisualEvent: { id: 1, name: 'Surf Current', playerId: 0, origin: 8 } }
    const first = { ...card, currentMove: 'current_second', players: players(15, 9) }
    const second = { ...first, currentMove: 'use_card', players: players(22, 9) }
    const visual = cellId => ({ players: [{ id: '0', cellId, fallen: false }, { id: '1', cellId: 9, fallen: false }] })
    let playback = stampCueQueue(null, updateTerrainPlayback(createTerrainPlayback(start), card), 1000)
    playback = stampCueQueue(playback, updateTerrainPlayback(playback, first), 1200)
    let projected = projectTerrainSnapshot(visual(15), playback, false, 1200)
    expect(projected.motions[0]).toMatchObject({ from: 8, to: 15, startedAt: 1200, durationMs: 600 })
    expect(projected.activeEffect).toMatchObject({ name: 'Surf Current', startedAt: 1000 })
    const prior = playback
    playback = stampCueQueue(prior, updateTerrainPlayback(prior, second), 1500)
    projected = projectTerrainSnapshot(visual(22), playback, false, 1500)
    expect(projected.motions[0]).toMatchObject({ from: 15, to: 22, startedAt: 1500 })
    expect(projected.activeEffect.startedAt).toBe(1000)
    expect(playback.queue).toHaveLength(1)
    expect(catchUpCueQueue(playback, prior.queue[0], 1200, 1800, c => c.durationMs)).toBe(playback)
    expect(projectTerrainSnapshot(visual(22), playback, true, 1500).activeEffect).toBe(null)
    expect(updateTerrainPlayback(playback, second, true).parallelEffect).toBe(null)
    expect(updateTerrainPlayback(playback, first, false, 'history').parallelEffect).toBe(null)
})
