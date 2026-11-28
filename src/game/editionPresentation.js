import { SurfKingGame, canManeuver, canClassicDropIn, classicCardOptions, MAX_ENERGY as CLASSIC_MAX_ENERGY } from './SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, r1MoveTargets, MAX_ENERGY as R1_MAX_ENERGY } from './r1/SurfKingR1'

// The engine owns legality. This contract adapts existing state and move signatures;
// it must not apply R1 rules to Classic or infer unrecorded effects.
export function resolveGameDefinition({ ruleset, positions }) {
    if (ruleset === 'legacy') return SurfKingGame
    if (ruleset === 'R1') return SurfKingR1
    return positions === 'draft' ? SurfKingR1StrategicDraft : SurfKingR1Adaptive
}

export function isClassicState(G, ctx) {
    return G?.ruleset !== 'R1' && (Array.isArray(G?.events) || ['phaseA', 'phaseB'].includes(ctx?.phase))
}

export function editionMoveTargets(G, ctx) {
    if (G.ruleset === 'R1') return r1MoveTargets(G, ctx)
    const from = G.players?.[ctx?.currentPlayer]?.cellPosition
    return G.cells.flatMap((_, id) => G.cells[from] && canManeuver(G, ctx, from, id) ? [id] : [])
}

export function editionWinner(G) {
    if (G.ruleset === 'R1') return G.winner ?? null
    // Same beach scan as Classic endIf (which returns a player object).
    return SurfKingGame.endIf(G)?.winner?.position ?? null
}

export function r1RoundOrder(G, ctx) {
    return G.order.map((id, slot) => ({
        id, status: slot < G.completedInRound ? 'played' :
            G.winner == null && String(id) === String(ctx.currentPlayer) ? 'now' : 'next',
    }))
}

export function editionRoundOrder(G, ctx) {
    if (G.ruleset === 'R1') return r1RoundOrder(G, ctx)
    const winner = editionWinner(G)
    return G.order.map(id => ({
        id,
        status: G.players[id].played ? 'played' :
            winner == null && String(id) === String(ctx.currentPlayer) ? 'now' : 'next',
    }))
}

export function editionEnergyCap(G) {
    return G.ruleset === 'R1' ? R1_MAX_ENERGY : CLASSIC_MAX_ENERGY
}

export function normalizeHistoryArgs(move, args, previous) {
    const G = previous?.G
    if (!isClassicState(G, previous?.ctx)) return args
    if (move === 'maneuver') return [args[1]]
    if (move === 'useCard') {
        const to = Array.isArray(args[1]) ? args[1][0] : undefined
        const name = G.players?.[previous.ctx.currentPlayer]?.cards?.[args[0]]?.Name
        const target = ['Big wave', 'Sunburn', 'Change'].includes(name) ? G.cells?.[to]?.player?.position : undefined
        return [args[0], to, target]
    }
    if (move === 'dropIn') return [args[0], undefined, G.cells?.[args[0]]?.player?.position]
    return args
}

export function classicTargetHighlight(G, ctx, selection) {
    if (editionWinner(G) != null) return { kind: 'move', cellIds: [], preview: false }
    if (selection) {
        const { kind, cellIds } = classicCardOptions(G, ctx, selection.cardPos)
        return { kind, cellIds, preview: false }
    }
    if (G.currentMove === 'drop_in' && ctx.phase !== 'phaseA') {
        const cellIds = G.cells.flatMap((_, id) => canClassicDropIn(G, ctx, id) ? [id] : [])
        return { kind: 'attack', cellIds, playerIds: cellIds.map(id => G.cells[id].player.position), preview: false }
    }
    return { kind: 'move', cellIds: editionMoveTargets(G, ctx), preview: false }
}
export { classicCardOptions }
