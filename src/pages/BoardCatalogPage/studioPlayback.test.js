import { studioCardPlan, studioMotionPlan, projectStudioCue, STUDIO_CARD_NAMES } from './studioPlayback'
import { createBoardCatalog, catalogCurrentRoute, catalogJumpTarget, catalogChangePlan, setCatalogSurferFallen } from './catalogState'
import { collectCardCue } from '../../game/cardPresentation'
import { advanceTerrainPlayback, TERRAIN_MOVE_MS } from '../../game/terrainPresentation'
import { FALL_MS, REMOUNT_MS } from '../../game/combatPresentation'

const base = () => ({ ...createBoardCatalog(), surfers: { '0': 8, '1': 15 },
    obstacles: { 4: 'Stone', 17: 'Storm', 26: 'Island', 35: 'Cyclone', 44: 'Shark' } })

test.each(STUDIO_CARD_NAMES)('uses the match card contract and total duration for %s', name => {
    let catalog = base()
    if (name === 'Lifeguard float') catalog = setCatalogSurferFallen(catalog, '0', true)
    const before = JSON.stringify(catalog)
    const plan = studioCardPlan(catalog, '0', name, null, 7)
    expect(plan).not.toBeNull()
    const cue = plan.queue[0]
    const match = collectCardCue({ ruleset: 'R1' }, { ruleset: 'R1', players: { 0: {}, 1: {} },
        cardVisualEvent: { id: 7, name, playerId: 0 } })
    expect(cue.name).toBe(name)
    expect(cue.key).toBe(match.key)
    expect(cue.studioPreview).toBe(true)
    expect(plan.queue.reduce((sum, stage) => sum + stage.durationMs, 0)).toBe(match.durationMs)
    expect(projectStudioCue({ players: [] }, cue, 1000).cardVisualEvent).toEqual({ ...cue, durationMs: match.durationMs, startedAt: 1000 })
    expect(JSON.stringify(catalog)).toBe(before)
})

test('Surf Current stages each prepared destination and shares guarded advancement', () => {
    const catalog = base(), route = catalogCurrentRoute(catalog, '0')
    expect(route.length).toBe(2)
    const plan = studioCardPlan(catalog, '0', 'Surf Current', null, 1)
    expect(plan.queue.map(stage => stage.catalog.surfers['0'])).toEqual(route)
    expect(plan.finalCatalog.surfers['0']).toBe(route[1])
    expect(plan.queue.map(stage => stage.durationMs)).toEqual([1100, 1400])
    const playback = { queue: plan.queue, stageKeys: plan.queue.map(c => c.key), stage: true }
    const next = advanceTerrainPlayback(playback, plan.queue[0].key)
    expect(next.queue[0].catalog.surfers['0']).toBe(route[1])
    expect(projectStudioCue({ players: [] }, next.queue[0], 2100).activeEffect).toMatchObject({ key: plan.queue[0].key, startedAt: 1000, durationMs: 2500 })
    expect(advanceTerrainPlayback(next, plan.queue[0].key)).toBe(next)
    expect(studioCardPlan(catalog, '0', 'Surf Current', null, 2, true).queue.map(c => c.durationMs)).toEqual([150, 150])
})

test('Lifeguard retains the fallen pose until rescue; motion uses shared durations', () => {
    const catalog = base()
    expect(studioCardPlan(catalog, '0', 'Lifeguard float', null, 1)).toBeNull()
    const fall = studioMotionPlan(catalog, '0', 'fall', 1)
    expect(fall.queue[0].durationMs).toBe(FALL_MS)
    const fallen = fall.finalCatalog
    expect(studioMotionPlan(fallen, '0', 'fall', 2)).toBeNull()
    const rescue = studioCardPlan(fallen, '0', 'Lifeguard float', null, 2)
    expect(rescue.queue.map(c => !!c.catalog.fallen?.['0'])).toEqual([true, false])
    expect(rescue.queue.map(c => c.durationMs)).toEqual([2700, 2500])
    expect(rescue.finalCatalog.fallen?.['0']).toBeUndefined()
    expect(studioMotionPlan(fallen, '0', 'recover', 3).queue[0].durationMs).toBe(REMOUNT_MS)
    expect(studioMotionPlan(catalog, '0', 'glide', 4).queue[0].durationMs).toBe(TERRAIN_MOVE_MS)
})

test('Jumping and Change retain original illustrative placement and target data', () => {
    const catalog = base(), jump = catalogJumpTarget(catalog, '0'), change = catalogChangePlan(catalog, '0')
    expect(studioCardPlan(catalog, '0', 'Jumping', null, 1).finalCatalog.surfers['0']).toBe(jump)
    const plan = studioCardPlan(catalog, '0', 'Change', null, 2)
    expect(plan.queue[0].targetOrigin).toBe(change.targetCell)
    expect(plan.queue[0].targetId).toBe(Number(change.targetId))
    expect(plan.finalCatalog.surfers[change.targetId]).toBe(change.origin)
})

test('obstacle formation works without riders and unsupported or missing actors return no cue', () => {
    const catalog = { surfers: {}, obstacles: { 8: 'Stone' } }
    expect(studioCardPlan(catalog, '0', 'Stone', 8, 1).queue[0].to).toBe(8)
    expect(studioCardPlan(catalog, '0', 'Storm', null, 2)).toBeNull()
    expect(studioCardPlan(catalog, '0', 'Sunburn', null, 3)).toBeNull()
    expect(studioCardPlan(base(), '0', 'Bottled water', null, 4)).toBeNull()
    expect(studioMotionPlan(catalog, '0', 'glide', 5)).toBeNull()
})
