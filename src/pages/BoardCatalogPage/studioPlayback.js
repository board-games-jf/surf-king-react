import { collectCardCue } from '../../game/cardPresentation'
import { FALL_MS, REMOUNT_MS } from '../../game/combatPresentation'
import { TERRAIN_MOVE_MS } from '../../game/terrainPresentation'
import { OBSTACLE_TYPES, nearbyCatalogCell, catalogJumpTarget, jumpCatalogSurfer, catalogCurrentRoute,
    catalogChangePlan, applyCatalogChange, placeCatalogAsset, setCatalogSurferFallen } from './catalogState'

const amounts = { Sunburn: 1, 'Big wave': 2, Tsunami: 3, 'Energy x2': 2, 'Lifeguard float': 3 }
export const STUDIO_CARD_NAMES = Object.freeze(['Sunburn', 'Big wave', 'Tsunami', 'Amulet', 'Stone', 'Storm',
    'Cyclone', 'Island', 'Energy x2', 'Lifeguard float', 'Jumping', 'Surf Current', 'Change', 'Hang loose'])

// Illustrative outcomes only. Use the same public cue normalizer and durations
// as a match, never invoke a rule engine or pretend to execute a legal move.
export function studioCardPlan(catalog, surferId, name, selectedCell, id, reduced = false) {
    if (!STUDIO_CARD_NAMES.includes(name)) return null
    const playerId = Number(surferId), origin = catalog.surfers[surferId]
    const obstacle = OBSTACLE_TYPES.includes(name)
    const to = obstacle ? (catalog.obstacles[selectedCell] === name ? Number(selectedCell) :
        Number(Object.keys(catalog.obstacles).find(cell => catalog.obstacles[cell] === name))) : origin
    if (obstacle ? !Number.isInteger(to) : !Number.isInteger(origin)) return null
    if (name === 'Lifeguard float' && !catalog.fallen?.[surferId]) return null
    const players = Object.fromEntries(Object.entries(catalog.surfers).map(([key, cellPosition]) => [key, { cellPosition }]))
    // Obstacle formation requires no rider. Use the selected visual identity
    // solely to normalize a cue when the board has no placed surfers.
    if (obstacle && !players[playerId]) players[playerId] = {}
    const source = { ruleset: 'R1', players }
    const change = name === 'Change' ? catalogChangePlan(catalog, surferId) : null
    const route = name === 'Surf Current' ? catalogCurrentRoute(catalog, surferId) : []
    const jump = name === 'Jumping' ? catalogJumpTarget(catalog, surferId) : null
    if ((name === 'Change' && !change) || (name === 'Surf Current' && !route.length) ||
        (name === 'Jumping' && jump == null)) return null
    const event = { id, name, playerId, origin,
        to: change ? change.targetCell : name === 'Jumping' ? jump : route.length ? route[route.length - 1] : to,
        targetId: change ? Number(change.targetId) : playerId,
        targetOrigin: change?.targetCell ?? origin, amount: amounts[name] || 0 }
    const normalized = collectCardCue(source, { ...source, cardVisualEvent: event })
    if (!normalized) return null
    const card = { ...normalized, studioPreview: true }
    let first = catalog, finalCatalog = catalog, follow = null, focus = event.to
    if (name === 'Jumping') first = finalCatalog = jumpCatalogSurfer(catalog, surferId)
    if (change) { first = finalCatalog = applyCatalogChange(catalog, change); focus = change.origin }
    if (name === 'Surf Current') {
        first = placeCatalogAsset(catalog, route[0], 'Surfer', surferId)
        finalCatalog = route.length > 1 ? placeCatalogAsset(first, route[1], 'Surfer', surferId) : first
        if (route.length > 1) follow = { kind: 'wait', durationMs: card.durationMs - 1100, catalog: finalCatalog }
    }
    if (name === 'Lifeguard float') {
        finalCatalog = setCatalogSurferFallen(catalog, surferId, false)
        follow = { kind: 'recover', riders: [{ playerId, amount: 3 }], durationMs: card.durationMs - 2700, catalog: finalCatalog }
    }
    const firstDuration = follow ? card.durationMs - follow.durationMs : card.durationMs
    return { focus, finalCatalog, protection: ['Amulet', 'Hang loose'].includes(name) ? name : null,
        queue: [{ ...card, catalog: first, effectDurationMs: card.durationMs, durationMs: reduced && follow ? 150 : firstDuration },
            ...(follow ? [{ ...follow, key: card.key + ':follow', durationMs: reduced ? 150 : follow.durationMs,
                effect: card, effectOffsetMs: reduced ? 150 : firstDuration }] : [])] }
}

export function studioMotionPlan(catalog, surferId, kind, id) {
    const cell = catalog.surfers[surferId]
    if (!Number.isInteger(cell)) return null
    let focus = cell, next, durationMs
    if (kind === 'glide') {
        focus = nearbyCatalogCell(catalog, surferId)
        if (focus == null) return null
        next = placeCatalogAsset(catalog, focus, 'Surfer', surferId)
        durationMs = TERRAIN_MOVE_MS
    } else if (kind === 'fall' || kind === 'recover') {
        const fallen = kind === 'fall'
        if (!!catalog.fallen?.[surferId] === fallen) return null
        next = setCatalogSurferFallen(catalog, surferId, fallen)
        durationMs = fallen ? FALL_MS : REMOUNT_MS
    } else return null
    return { focus, finalCatalog: next, queue: [{ key: 'studio:' + id + ':' + kind, kind, durationMs, catalog: next }] }
}

export function projectStudioCue(snapshot, cue, startedAt = null) {
    const effect = cue?.kind === 'card' ? cue : cue?.effect
    if (!effect) return snapshot
    const activeEffect = { ...effect, durationMs: cue?.kind === 'card' ? (cue.effectDurationMs ?? cue.durationMs) : effect.durationMs,
        startedAt: Number.isFinite(startedAt) ? startedAt - (cue.effectOffsetMs || 0) : null }
    return { ...snapshot, cardVisualEvent: activeEffect, activeEffect }
}
