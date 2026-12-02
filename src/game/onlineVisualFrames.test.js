import { selectOnlineVisualFrames, createOnlineTerrainPlayback, updateOnlineTerrainPlayback } from './onlineVisualFrames'
import { advanceTerrainPlayback, projectTerrainSnapshot } from './terrainPresentation'

const frame = (fromRevision, revision) => ({ fromRevision, revision, visual: { ruleset: 'R1' } })
test('selects only uninterrupted missing actions using explicit predecessor revisions', () => {
    const frames = [frame(0, 2), frame(2, 5), frame(5, 6), frame(6, 9)]
    expect(selectOnlineVisualFrames(frames, 2, 9)).toEqual(frames.slice(1))
    expect(selectOnlineVisualFrames(frames, 9, 9)).toEqual([])
    expect(selectOnlineVisualFrames(frames, 3, 9)).toBeNull()
    expect(selectOnlineVisualFrames(frames.filter((_, i) => i !== 2), 2, 9)).toBeNull()
    expect(selectOnlineVisualFrames(frames, 0, 10)).toBeNull()
    expect(selectOnlineVisualFrames(frames, 9, 6)).toBeNull()
    expect(selectOnlineVisualFrames([frames[1], frames[1]], 2, 5)).toBeNull()
    expect(selectOnlineVisualFrames(undefined, 0, 9)).toBeNull()
})

const state = (position, extra = {}) => ({
    ruleset: 'R1', turn: 1, winner: null, activeCellIds: [1, 2, 3, 4],
    cells: Array.from({ length: 53 }, () => ({ obstacle: null })),
    players: { 0: { position: 0, cellPosition: position, energy: 2, activeCard: [], fellOffTheBoard: -1 } },
    ...extra,
})
const visualFrame = (fromRevision, revision, visual) => ({ fromRevision, revision, visual })
const snapshot = G => ({ turn: G.turn, cells: G.cells.map((_, id) => ({ id, obstacleType: null })),
    players: [{ id: '0', cellId: G.players[0].cellPosition, fallen: false }] })

test('skipped polls play two consecutive glides at their real endpoints, once each', () => {
    const before = state(1), middle = state(2), latest = state(3)
    const frames = [visualFrame(0, 2, middle), visualFrame(2, 5, latest)]
    const baseline = createOnlineTerrainPlayback(before, 0, 'match')
    const playback = updateOnlineTerrainPlayback(baseline, latest, 5, frames, 'match')
    expect(playback.source).toBe(latest)
    expect(playback.queue.map(c => c.frameRevision)).toEqual([2, 5])
    expect(new Set(playback.queue.map(c => c.key)).size).toBe(2)
    const first = projectTerrainSnapshot(snapshot(latest), playback, false, 100)
    expect(first.players[0].cellId).toBe(2)
    expect(first.motions[0]).toEqual(expect.objectContaining({ from: 1, to: 2, startedAt: 100 }))
    const next = advanceTerrainPlayback(playback, playback.queue[0].key)
    const second = projectTerrainSnapshot(snapshot(latest), next, false, 700)
    expect(second.players[0].cellId).toBe(3)
    expect(second.motions[0]).toEqual(expect.objectContaining({ from: 2, to: 3, startedAt: 700 }))
    expect(updateOnlineTerrainPlayback(next, latest, 5, frames, 'match')).toBe(next)
    const finished = advanceTerrainPlayback(next, next.queue[0].key)
    expect(projectTerrainSnapshot(snapshot(latest), finished).motions).toEqual([])
})

test('card, cyclone and later movement are kept in accepted action order; missing frames resync', () => {
    const before = state(1)
    const route = { id: 1, playerId: 0, from: 1, via: 2, to: 3 }
    const middle = state(3, { cycloneTravelEvent: route, cycloneTravelEvents: [route],
        cardVisualEvent: { id: 1, playerId: 0, name: 'Change', origin: 1, to: 2, amount: 0 } })
    const latest = state(4, { cycloneTravelEvent: route, cycloneTravelEvents: [route],
        cardVisualEvent: middle.cardVisualEvent })
    const baseline = createOnlineTerrainPlayback(before, 1, 'match')
    const frames = [visualFrame(1, 2, middle), visualFrame(2, 4, latest)]
    const playback = updateOnlineTerrainPlayback(baseline, latest, 4, frames, 'match')
    expect(playback.queue.map(c => c.kind)).toEqual(['card', 'route', 'wait'])
    const first = projectTerrainSnapshot(snapshot(latest), playback, false, 0)
    expect(first.players[0].cellId).toBe(1)
    const routeStage = advanceTerrainPlayback(playback, playback.queue[0].key)
    expect(projectTerrainSnapshot(snapshot(latest), routeStage, false, 100).motions[0])
        .toEqual(expect.objectContaining({ from: 1, via: 2, to: 3 }))
    const reduced = projectTerrainSnapshot(snapshot(latest), routeStage, true, 100)
    expect(reduced.players[0].cellId).toBe(4)
    expect(reduced.motions).toEqual([])
    const gap = updateOnlineTerrainPlayback(baseline, latest, 4, frames.slice(1), 'match')
    expect(gap.source).toBe(latest)
    expect(gap.queue).toEqual([])
    expect(createOnlineTerrainPlayback(latest, 4, 'match').queue).toEqual([])
})

test('combat and victory groups preserve public outcomes before terminal presentation', () => {
    const before = state(1, { players: { ...state(1).players,
        1: { position: 1, cellPosition: 2, energy: 1, activeCard: [], fellOffTheBoard: -1 } } })
    const combat = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1, attackerDice: [6], defenderDice: [1] }
    const middle = { ...before, combatVisualEvent: combat, players: { ...before.players,
        1: { ...before.players[1], energy: 0, fellOffTheBoard: 1 } } }
    const latest = { ...middle, winner: 0, winnerReason: 'dominion' }
    const playback = updateOnlineTerrainPlayback(createOnlineTerrainPlayback(before, 0, 'match'),
        latest, 4, [visualFrame(0, 2, middle), visualFrame(2, 4, latest)], 'match')
    expect(playback.queue.map(c => c.kind)).toEqual(['combat', 'fall', 'victory'])
    expect(playback.queue[0]).toEqual(expect.objectContaining({ attackerDice: [6], defenderDice: [1], defenderLoss: 1 }))
    const finalMap = { ...snapshot(latest), winnerPlayerId: '0',
        players: [{ id: '0', cellId: 1, fallen: false }, { id: '1', cellId: 2, fallen: true }] }
    const first = projectTerrainSnapshot(finalMap, playback, false, 100)
    expect(first.winnerPlayerId).toBeUndefined()
    expect(first.players[1].fallen).toBe(false)
    const fall = advanceTerrainPlayback(playback, playback.queue[0].key)
    expect(projectTerrainSnapshot(finalMap, fall, false, 200).players[1].fallen).toBe(true)
    const victory = advanceTerrainPlayback(fall, fall.queue[0].key)
    expect(projectTerrainSnapshot(finalMap, victory, false, 300).winnerPlayerId).toBe('0')
})
