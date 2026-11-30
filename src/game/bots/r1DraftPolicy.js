import { isBeach, r1Neighbors, DROP_IN_RANGE } from '../r1/SurfKingR1'
import { isBot } from './controllers'

// Draft is a policy forecast, never a rule or a simulated engine mutation.
// Only the existing active graph and public initial terrain are consulted.
export function draftRouteMetrics(G) {
    const ids = G.activeCellIds || G.cells.map(c => c.position)
    const beaches = ids.filter(isBeach)
    const hazardous = id => G.cells[id]?.obstacle?.Name === 'Shark'
    const graph = new Map(ids.map(id => [id, r1Neighbors(id, G)]))
    const flood = safe => {
        const d = new Map(beaches.map(id => [id, 0])), queue = [...beaches]
        for (let i = 0; i < queue.length; i++) {
            for (const to of graph.get(queue[i]) || []) {
                if (d.has(to) || (safe && hazardous(to))) continue
                d.set(to, d.get(queue[i]) + 1)
                queue.push(to)
            }
        }
        return d
    }
    const distance = flood(false), safeDistance = flood(true)
    const forward = id => (graph.get(id) || []).filter(to => distance.get(to) === distance.get(id) - 1)
    const count = (safe, memo, id) => {
        if (safe && hazardous(id)) return 0
        if (isBeach(id)) return 1
        if (!memo.has(id)) memo.set(id, forward(id).reduce((sum, to) => sum + count(safe, memo, to), 0))
        return memo.get(id)
    }
    const all = new Map(), safe = new Map()
    const reachable = (id, depth, progressOnly = false) => {
        const seen = new Set([id])
        let frontier = [id]
        for (let step = 0; step < depth; step++) {
            const next = []
            for (const at of frontier) for (const to of progressOnly ? forward(at) : graph.get(at) || []) {
                if (!seen.has(to)) { seen.add(to); next.push(to) }
            }
            frontier = next
        }
        return seen
    }
    return {
        distance: id => distance.get(id) ?? Infinity,
        safeDistance: id => safeDistance.get(id) ?? Infinity,
        shortestPaths: id => count(false, all, id),
        safeShortestPaths: id => count(true, safe, id),
        forward, reachable, hazardous,
    }
}

// Stable tie variation avoids favoring a particular hex ID or consuming game RNG.
// The public state and acting seat are sufficient to reproduce a decision.
function tieKey(id, G, p) {
    let h = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(p.position + 1, 0x85ebca6b)
    for (const q of Object.values(G.players)) {
        if (Number.isInteger(q.cellPosition)) h ^= Math.imul(q.cellPosition + 1, (q.position + 1) * 7919)
    }
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
    return (h ^ (h >>> 16)) >>> 0
}

export function chooseR1DraftAction(G, ctx, level) {
    if (!isBot(level) || G.currentMove !== 'draft' || G.winner != null || ctx.gameover ||
        String(G.draft?.remainingPlayers?.[0]) !== String(ctx.currentPlayer)) return null
    const p = G.players[ctx.currentPlayer], candidates = G.draft?.available || []
    if (!p || !candidates.length) return null
    const routes = draftRouteMetrics(G)
    const rivals = Object.values(G.players).filter(q => q.position !== p.position && Number.isInteger(q.cellPosition))
    const advanced = level !== 'easy', hard = level === 'hard'
    const risk = p.energy <= 2 ? 2 : 1
    const canJump = p.cards.some(c => c.Name === 'Jumping')
    const rivalRoutes = hard ? rivals.map(q => ({
        cells: routes.reachable(q.cellPosition, 2, true),
        threat: q.energy >= p.energy ? 1 : .5,
    })) : []
    const score = id => {
        const d = routes.distance(id)
        if (!Number.isFinite(d)) return -Infinity
        const detour = Math.min(4, routes.safeDistance(id) - d)
        let value = -4 * d - 2 * detour * (advanced && canJump ? .65 : 1)
        if (!advanced) return value
        value += Math.log2(1 + routes.safeShortestPaths(id)) * 1.5 +
            Math.log2(1 + routes.shortestPaths(id)) * .4
        const nearby = routes.reachable(id, DROP_IN_RANGE)
        value -= rivals.filter(q => nearby.has(q.cellPosition)).reduce((sum, q) =>
            sum + (q.energy >= p.energy ? .8 : .3) * risk, 0)
        if (hard) {
            // Two-step forward corridors: prefer at least one safe, less contested route.
            // This is a bounded heuristic, not a prediction of hidden cards or future dice.
            const options = routes.forward(id).map(to => {
                const corridor = routes.reachable(to, 1, true)
                const pressure = rivalRoutes.reduce((sum, q) =>
                    sum + [...corridor].filter(cell => q.cells.has(cell)).length * q.threat, 0)
                return (routes.hazardous(to) ? -3 * risk : 0) - pressure * .6 +
                    Math.log2(1 + routes.safeShortestPaths(to)) * .5
            })
            value += Math.max(-4, ...options)
        }
        return value
    }
    const ranked = candidates.map(id => ({ id, score: score(id), tie: tieKey(id, G, p) }))
    ranked.sort((a, b) => b.score - a.score || b.tie - a.tie || a.id - b.id)
    return { move: 'chooseStart', args: [ranked[0].id] }
}
