import { canManeuver } from '../../game/SurfKingGame'
import { r1MoveTargets } from '../../game/r1/SurfKingR1'

// Expose only the information required to draw the map: no cards or deck contents.
export function createPublicMapSnapshot(G, ctx, selectedCellId = null) {
    if (!G || !Array.isArray(G.cells) || G.cells.length !== 53) {
        throw new Error('Surf King map requires exactly 53 game cells')
    }
    const stoneTurns = new Map()
    Object.values(G.players || {}).forEach((player) => {
        ;(player.activeCard || []).forEach((card) => {
            if (card.Name === 'Stone' && Number.isInteger(card.CellPosition)) {
                stoneTurns.set(card.CellPosition, card.RemaningTurn ?? null)
            }
        })
    })
    const activeCellId = G.players?.[ctx?.currentPlayer]?.cellPosition
    return {
        maneuverDestinations: G.ruleset === 'R1' ? r1MoveTargets(G, ctx) : G.cells.flatMap((_, id) =>
            G.cells[activeCellId] && canManeuver(G, ctx, activeCellId, id) ? [id] : []
        ),
        ...(G.activeCellIds ? { activeCellIds: G.activeCellIds.slice() } : {}),
        cells: G.cells.map((cell, id) => ({
            id,
            obstacleType: cell?.obstacle?.Name || null,
            remainingTurns: stoneTurns.get(id) ?? null,
        })),
        players: Object.values(G.players || {}).map((player) => ({
            id: String(player.position),
            ...(G.ruleset === 'R1' && (player.activeCard || []).some(card => card.Name === 'Amulet' || card.Name === 'Hang loose') ? { activeProtections: player.activeCard.filter(card => card.Name === 'Amulet' || card.Name === 'Hang loose').map(card => card.Name) } : {}),
            fallen: Number.isInteger(player.fellOffTheBoard) && player.fellOffTheBoard >= 0 && player.fellOffTheBoard <= G.turn,
            cellId: Number.isInteger(player.cellPosition) && player.cellPosition >= 0 && player.cellPosition < 53
                ? player.cellPosition : null,
        })),
        ...(G.ruleset === 'R1' ? { turnMarkerPlayerId: G.winner == null ? String(ctx.currentPlayer) : null, ...(G.winner != null ? { winnerPlayerId: String(G.winner) } : {}) } : {}),
        ...(G.ruleset === 'R1' && G.cycloneTravelEvent ? { cycloneTravelEvent: { ...G.cycloneTravelEvent } } : {}),
        ...(G.ruleset === 'R1' && G.terrainEnergyEvent ? { terrainEnergyEvent: G.terrainEnergyEvent } : {}),
        ...(G.ruleset === 'R1' && G.cardVisualEvent ? { cardVisualEvent: G.cardVisualEvent } : {}),
        turn: G.turn,
        activePlayerId: ctx?.currentPlayer == null ? null : String(ctx.currentPlayer),
        selectedCellId: Number.isInteger(selectedCellId) && selectedCellId >= 0 && selectedCellId < 53 && (!G.activeCellIds || G.activeCellIds.includes(selectedCellId))
            ? selectedCellId : null,
    }
}
