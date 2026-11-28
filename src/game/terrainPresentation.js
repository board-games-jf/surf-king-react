// Presentation-only terrain timeline. Never dispatch moves, choose exits or consume RNG.
export const TERRAIN_MOVE_MS = 950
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

// Classic provides an ordered action batch; R1 provides at most one route and
// one terrain energy outcome per move. Their sequence counters are independent.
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
        const route = current.cycloneTravelEvent
        if (fresh(route, previous.cycloneTravelEvent?.id) &&
            previous.players?.[route.playerId]?.cellPosition === route.from &&
            current.players?.[route.playerId]?.cellPosition === route.to) add(route, 'r1-route', route.from)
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

export function createTerrainPlayback(source, fast = false, resetKey = null) {
    return { source, fast, resetKey, queue: [], stage: false }
}

export function updateTerrainPlayback(playback, source, fast = false, resetKey = null) {
    if (playback.source === source && playback.fast === fast && playback.resetKey === resetKey) return playback
    if (playback.resetKey !== resetKey || fast || !source || !playback.source ||
        source.ruleset !== playback.source.ruleset || source.turn < playback.source.turn ||
        (source.classicTerrainSequence ?? 0) < (playback.source.classicTerrainSequence ?? 0) ||
        (source.cycloneTravelEvent?.id ?? 0) < (playback.source.cycloneTravelEvent?.id ?? 0) ||
        (source.terrainEnergyEvent?.id ?? 0) < (playback.source.terrainEnergyEvent?.id ?? 0)) {
        return createTerrainPlayback(source, fast, resetKey)
    }
    const added = terrainPresentationPlan(playback.source, source)
    // Preserve notices in FIFO order even when a human acts quickly, but never
    // move a rider back to a historical position after a newer engine state.
    const changed = added.length > 0 || Object.entries(source.players || {}).some(([id, p]) => {
        const prior = playback.source.players?.[id]
        return !prior || p.cellPosition !== prior.cellPosition || p.energy !== prior.energy ||
            p.fellOffTheBoard !== prior.fellOffTheBoard
    })
    return { source, fast, resetKey, queue: [...playback.queue, ...added],
        stage: playback.queue.length ? playback.stage && !changed : added.length > 0 }
}

export function advanceTerrainPlayback(playback, key) {
    if (playback.queue[0]?.key !== key) return playback
    const queue = playback.queue.slice(1)
    return { ...playback, queue, stage: playback.stage && queue.length > 0 }
}

// Stage only public visual positions; legal actions and engine state remain live.
// The first pending route for each rider defines their next visual position.
export function projectTerrainSnapshot(snapshot, playback, reducedMotion = false) {
    const cue = playback.queue[0] || null
    const staged = playback.stage && !reducedMotion
    const players = staged ? snapshot.players.map(player => {
        const routes = playback.queue.filter(item => item.kind === 'route' && String(item.playerId) === player.id)
        if (!routes.length) return player
        const active = routes[0] === cue
        return { ...player, cellId: active ? routes[0].to : routes[0].from,
            fallen: active && routes.length === 1 ? player.fallen : false }
    }) : snapshot.players
    return { ...snapshot, players,
        cycloneTravelEvent: staged && cue?.kind === 'route' ? cue : undefined,
        terrainEnergyEvent: undefined, terrainCue: cue }
}
