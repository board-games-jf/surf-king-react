import { collectCardCue } from './cardPresentation'
import { collectCombatCue, collectLifecycleCues, isPublicFallen } from './combatPresentation'
import { collectVictoryCue, projectVictory } from './victoryPresentation'
import { editionWinner } from './editionPresentation'

// Presentation-only action timeline. Never dispatch moves, choose exits or consume RNG.
export const TERRAIN_MOVE_MS = 600
export const CYCLONE_TRAVEL_MS = 1750
export const TERRAIN_GAIN_MS = 3000
export const TERRAIN_LOSS_MS = 1800
const sources = ['Shark', 'Stone', 'Storm', 'Island']

function validHex(id, G) {
    return Number.isInteger(id) && id >= 0 && id < 53 && (!G.activeCellIds || G.activeCellIds.includes(id))
}
function fresh(event, previousId) {
    return event && Number.isInteger(event.id) && event.id > (previousId ?? 0)
}

// Validate a complete action-scoped route before displaying any segment.
// Legacy snapshots retain the singular cue as a compatibility fallback.
export function collectR1CycloneRoutes(previous, current) {
    const last = current.cycloneTravelEvent
    if (!fresh(last, previous.cycloneTravelEvent?.id)) return []
    const routes = (current.cycloneTravelEvents ?? [last]).filter(event =>
        fresh(event, previous.cycloneTravelEvent?.id))
    if (!routes.length || routes[routes.length - 1].id !== last.id) return []
    const playerId = last.playerId
    let position = previous.players?.[playerId]?.cellPosition
    let id = previous.cycloneTravelEvent?.id ?? 0
    for (const route of routes) {
        if (route.playerId !== playerId || route.id <= id || route.from !== position ||
            (id !== (previous.cycloneTravelEvent?.id ?? 0) && route.via !== position) ||
            ![route.from, route.via, route.to].every(hex => validHex(hex, current)) ||
            route.via === route.to) return []
        id = route.id
        position = route.to
    }
    return current.players?.[playerId]?.cellPosition === position ? routes : []
}

// Classic and R1 provide ordered action routes. R1 has a separate energy counter.
export function collectTerrainCues(previous, current) {
    if (!previous || !current || previous.ruleset !== current.ruleset) return []
    const cues = []
    const positions = new Map(Object.entries(previous.players || {}).map(([id, p]) => [id, p.cellPosition]))
    const add = (event, namespace, routeFrom) => {
        const playerId = String(event.playerId)
        if (!current.players?.[playerId]) return
        if (event.source === 'Cyclone' || namespace === 'r1-route') {
            const from = routeFrom
            if (![from, event.via, event.to].every(id => validHex(id, current)) || event.via === event.to) return
            cues.push({ key: namespace + ':' + event.id, kind: 'route', id: event.id,
                playerId: Number(playerId), from, via: event.via, to: event.to, durationMs: CYCLONE_TRAVEL_MS })
            positions.set(playerId, event.to)
        } else {
            if (!sources.includes(event.source) || !Number.isFinite(event.amount) || event.amount < 0) return
            const to = event.to ?? current.players[playerId].cellPosition
            if (!validHex(to, current)) return
            const direction = event.direction === 'gain' ? 'gain' : 'loss'
            cues.push({ key: namespace + ':' + event.id, kind: 'energy', id: event.id,
                playerId: Number(playerId), source: event.source, direction, amount: event.amount, to,
                durationMs: direction === 'gain' && event.amount > 0 ? TERRAIN_GAIN_MS : TERRAIN_LOSS_MS })
        }
    }
    if (current.ruleset === 'R1') {
        for (const route of collectR1CycloneRoutes(previous, current)) add(route, 'r1-route', route.from)
        const energy = current.terrainEnergyEvent
        if (fresh(energy, previous.terrainEnergyEvent?.id)) add(energy, 'r1-energy')
    } else {
        const seen = new Set()
        const events = (current.classicTerrainEvents || []).filter(e => fresh(e, previous.classicTerrainSequence))
            .slice().sort((a, b) => a.id - b.id)
        for (const event of events) {
            if (seen.has(event.id)) continue
            seen.add(event.id)
            add(event, 'classic', positions.get(String(event.playerId)))
        }
    }
    return cues
}

export function terrainPresentationPlan(previous, current) {
    const cues = collectTerrainCues(previous, current)
    if (cues[0]?.kind === 'energy' &&
        previous.players?.[cues[0].playerId]?.cellPosition !== current.players?.[cues[0].playerId]?.cellPosition) {
        return [{ key: 'approach:' + cues[0].key, kind: 'wait', durationMs: TERRAIN_MOVE_MS }, ...cues]
    }
    return cues
}

export function terrainPresentationDuration(previous, current) {
    return terrainPresentationPlan(previous, current).reduce((sum, cue) => sum + cue.durationMs, 0)
}

// A played card precedes the actual terrain outcomes of the same accepted action.
export function actionPresentationPlan(previous, current, sequence = 0) {
    const terrain = terrainPresentationPlan(previous, current)
    const card = collectCardCue(previous, current)
    const combat = collectCombatCue(previous, current)
    const life = collectLifecycleCues(previous, current, sequence)
    const victory = collectVictoryCue(previous, current, editionWinner)
    const first = card ? [{ ...card, hasTerrainRoute: terrain.some(cue => cue.kind === 'route') }] : combat ? [combat] : []
    const movedFall = life.some(cue => cue.kind === 'fall' && cue.riders.some(({ playerId }) =>
        previous.players[playerId]?.cellPosition !== current.players[playerId]?.cellPosition))
    // Ordinary movement has no route cue, but finish travel before water entry.
    const movedWinner = victory && previous.players?.[victory.playerId]?.cellPosition !== current.players?.[victory.playerId]?.cellPosition
    const approach = !first.length && !terrain.length && (movedFall || movedWinner) ?
        [{ key: 'life:' + sequence + ':approach', kind: 'wait', durationMs: TERRAIN_MOVE_MS }] : []
    const plan = [...first, ...terrain, ...approach, ...life, ...(victory ? [victory] : [])]
    return attachMovementCues(previous, current, plan, sequence)
}

// Ordinary moves use the same action clock. Routes already carry their own
// authoritative origin/obstacle/destination, so never add a second glide.
export function attachMovementCues(previous, current, plan, sequence) {
    if (!previous || !current || previous.ruleset !== current.ruleset) return plan
    const routed = new Set(plan.filter(cue => cue.kind === 'route').map(cue => String(cue.playerId)))
    const card = plan[0]?.kind === 'card' ? plan[0] : null
    const moves = Object.entries(current.players || {}).flatMap(([playerId, p]) => {
        const from = previous.players?.[playerId]?.cellPosition, to = p.cellPosition
        if (routed.has(playerId) || from === to || !validHex(from, current) || !validHex(to, current)) return []
        const jump = card?.name === 'Jumping' && !card.classic && Number(playerId) === card.playerId
        const swap = card?.name === 'Change' && !card.hasTerrainRoute
        return [{ playerId: Number(playerId), from, to, kind: 'glide',
            durationMs: jump ? 1450 : TERRAIN_MOVE_MS, rendererSpecific: false,
            ...(jump ? { style: 'jump', delayMs: 350 } : swap ? { style: 'swap' } : {}) }]
    })
    if (!moves.length) return plan
    if (!plan.length) return [{ key: 'move:' + sequence, kind: 'wait', durationMs: TERRAIN_MOVE_MS, motions: moves }]
    const first = plan[0]
    return [{ ...first, motions: moves }, ...plan.slice(1)]
}

// A route may span several cues. Do not allow human actions to supersede a
// currently staged R1 Cyclone sequence before its last redirect has played.
export function isR1CycloneResolving(playback) {
    return playback.source?.ruleset === 'R1' && playback.queue.some(cue =>
        cue.kind === 'route' && playback.stageKeys.includes(cue.key))
}

export function createTerrainPlayback(source, fast = false, resetKey = null) {
    return { source, fast, resetKey, queue: [], stage: false, stageKeys: [], sequence: 0, parallelEffect: null }
}

export function updateTerrainPlayback(playback, source, fast = false, resetKey = null) {
    if (playback.source === source && playback.fast === fast && playback.resetKey === resetKey) return playback
    if (playback.resetKey !== resetKey || fast || !source || !playback.source ||
        source.ruleset !== playback.source.ruleset || source.turn < playback.source.turn ||
        (source.classicTerrainSequence ?? 0) < (playback.source.classicTerrainSequence ?? 0) ||
        (source.cycloneTravelEvent?.id ?? 0) < (playback.source.cycloneTravelEvent?.id ?? 0) ||
        (source.terrainEnergyEvent?.id ?? 0) < (playback.source.terrainEnergyEvent?.id ?? 0) ||
        (source.cardVisualEvent?.id ?? 0) < (playback.source.cardVisualEvent?.id ?? 0) ||
        (source.combatVisualEvent?.id ?? 0) < (playback.source.combatVisualEvent?.id ?? 0)) {
        return createTerrainPlayback(source, fast, resetKey)
    }
    const sequence = playback.sequence + 1
    const added = actionPresentationPlan(playback.source, source, sequence)
    // Never replay an obsolete rider position after a newer engine state.
    const changed = added.length > 0 || Object.entries(source.players || {}).some(([id, p]) => {
        const prior = playback.source.players?.[id]
        return !prior || p.cellPosition !== prior.cellPosition || p.energy !== prior.energy ||
            p.fellOffTheBoard !== prior.fellOffTheBoard
    })

    // A later accepted move must not wait behind unrelated cosmetic cues.
    // Keep causal sequences (routes, lifecycle, combat and victory) intact.
    // Superseded ordinary glides settle at their authoritative endpoint.
    const travel = added.some(cue => cue.kind === 'route' || cue.motions?.length)
    const causal = playback.queue.some(cue => ['route', 'fall', 'recover', 'combat', 'victory'].includes(cue.kind))
    const prioritize = travel && !causal
    const head = playback.queue[0]
    // Surf Current's existing rider-following effect can safely overlap travel.
    // Only an already started effect may continue, with its original timestamp.
    const parallelEffect = prioritize && head?.kind === 'card' && head.name === 'Surf Current' &&
        !head.motions?.length && playback.stageKeys.includes(head.key) && Number.isFinite(playback.cueStartedAt)
        ? { ...head, startedAt: playback.cueStartedAt }
        : playback.parallelEffect
    const queue = [...(prioritize ? [] : playback.queue), ...added]
    const stageKeys = changed ? added.map(cue => cue.key) : playback.stageKeys
    const nextEffect = queue[0]?.kind
    return { source, fast, resetKey, queue, stage: stageKeys.length > 0, stageKeys, sequence,
        parallelEffect: ['card', 'energy', 'fall', 'recover', 'combat', 'victory'].includes(nextEffect) ? null : parallelEffect }
}

export function advanceTerrainPlayback(playback, key) {
    if (playback.queue[0]?.key !== key) return playback
    const queue = playback.queue.slice(1)
    const stageKeys = playback.stageKeys.filter(stageKey => stageKey !== key)
    return { ...playback, queue, stage: stageKeys.length > 0, stageKeys,
        parallelEffect: ['card', 'energy', 'fall', 'recover', 'combat', 'victory'].includes(queue[0]?.kind)
            ? null : playback.parallelEffect }
}

// Stage only public visual positions; legal actions and engine state remain live.
// The first pending route for each rider defines their next visual position.
export function projectTerrainSnapshot(snapshot, playback, reducedMotion = false, startedAt = null) {
    const cue = playback.queue[0] || null
    const visual = !reducedMotion ? cue?.visualFrame : null
    // For online catch-up, only the active action's endpoint and stages
    // drive the renderer. Later public frames must not teleport its riders.
    const actionQueue = visual ? playback.queue.filter(item => item.frameRevision === cue.frameRevision) : playback.queue
    const stageKeys = visual ? actionQueue.map(item => item.key) : playback.stageKeys
    if (visual) snapshot = { ...snapshot, turn: visual.turn,
        cells: snapshot.cells.map(cell => ({ ...cell, obstacleType: visual.cells[cell.id]?.obstacle?.Name ?? null, remainingTurns: null })),
        players: snapshot.players.map(player => {
            const rider = visual.players[player.id]
            return rider ? { ...player, cellId: rider.cellPosition, energy: rider.energy,
                fallen: isPublicFallen(rider, visual.turn),
                activeProtections: rider.activeCard.map(card => card.Name) } : player
        }),
    }
    const staged = playback.stage && !reducedMotion
    const activeStage = staged && stageKeys.includes(cue?.key)
    const players = staged ? snapshot.players.map(player => {
        const routes = actionQueue.filter(item => item.kind === 'route' && stageKeys.includes(item.key) && String(item.playerId) === player.id)
        const lifecycle = actionQueue.find(item => ['fall', 'recover'].includes(item.kind) &&
            stageKeys.includes(item.key) && item.riders.some(rider => String(rider.playerId) === player.id))
        const active = routes[0] === cue
        const moveCue = actionQueue.find(item => stageKeys.includes(item.key) &&
            item.motions?.some(motion => String(motion.playerId) === player.id))
        const pendingMove = moveCue && moveCue !== cue ? moveCue.motions.find(motion => String(motion.playerId) === player.id) : null
        // A pending lifecycle stage holds the prior pose; the existing 3D
        // sampler starts only when that stage becomes active.
        const fallen = lifecycle ? (lifecycle === cue ? lifecycle.kind === 'fall' : lifecycle.kind === 'recover') :
            routes.length && (!active || routes.length > 1) ? false : player.fallen
        if (!routes.length && !pendingMove && fallen === player.fallen) return player
        return { ...player, cellId: routes.length ? (active ? routes[0].to : routes[0].from) : pendingMove?.from ?? player.cellId, fallen }
    }) : snapshot.players
    const motions = activeStage ? [
        ...(cue.motions || []),
        ...(cue.kind === 'route' ? [{ playerId: cue.playerId, from: cue.from, via: cue.via, to: cue.to,
            kind: 'route', durationMs: cue.durationMs }] : [])
    ].filter(motion => players.some(p => p.id === String(motion.playerId) && p.cellId === motion.to))
        .map(motion => ({ ...motion, key: cue.key + ':' + motion.playerId, startedAt })) : []
    const lifecycleMotions = activeStage && ['fall', 'recover'].includes(cue.kind) ? cue.riders.map(rider => ({
        playerId: rider.playerId, kind: cue.kind, key: cue.key + ':' + rider.playerId,
        durationMs: cue.durationMs, startedAt
    })) : []
    const activeEffect = activeStage && ['energy', 'card'].includes(cue.kind) ? { ...cue, startedAt }
        : !reducedMotion ? playback.parallelEffect ?? null : null
    return { ...projectVictory(snapshot, playback), players, motions, lifecycleMotions, activeEffect,
        cycloneTravelEvent: activeStage && cue?.kind === 'route' ? cue : undefined,
        cardVisualEvent: activeEffect?.kind === 'card' ? activeEffect : undefined,
        terrainEnergyEvent: undefined, terrainCue: cue }
}
