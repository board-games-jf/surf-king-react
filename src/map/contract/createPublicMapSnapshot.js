import { victoryReason } from '../../game/victoryPresentation'
import { isPublicFallen } from '../../game/combatPresentation'
import { editionMoveTargets, editionWinner, isClassicState } from '../../game/editionPresentation'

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
    const winner = editionWinner(G)
    const hasTurnMarker = G.ruleset === 'R1' || isClassicState(G, ctx)
    return {
        maneuverDestinations: editionMoveTargets(G, ctx),
        ...(G.activeCellIds ? { activeCellIds: G.activeCellIds.slice() } : {}),
        cells: G.cells.map((cell, id) => ({
            id,
            obstacleType: cell?.obstacle?.Name || null,
            remainingTurns: stoneTurns.get(id) ?? null,
        })),
        players: Object.values(G.players || {}).map((player) => ({
            id: String(player.position),
            ...((player.activeCard || []).some(card => card.Name === 'Amulet' || card.Name === 'Hang loose') ? { activeProtections: player.activeCard.filter(card => card.Name === 'Amulet' || card.Name === 'Hang loose').map(card => card.Name) } : {}),
            fallen: isPublicFallen(player, G.turn),
            cellId: Number.isInteger(player.cellPosition) && player.cellPosition >= 0 && player.cellPosition < 53
                ? player.cellPosition : null,
        })),
        ...(hasTurnMarker ? { turnMarkerPlayerId: winner == null && ctx?.currentPlayer != null ? String(ctx.currentPlayer) : null, ...(winner != null ? { winnerPlayerId: String(winner), winnerReason: victoryReason(G) } : {}) } : {}),
        ...(hasTurnMarker && G.cycloneTravelEvent ? { cycloneTravelEvent: { ...G.cycloneTravelEvent } } : {}),
        ...(hasTurnMarker && G.terrainEnergyEvent ? { terrainEnergyEvent: { ...G.terrainEnergyEvent } } : {}),
        ...(G.ruleset === 'R1' && G.cardVisualEvent ? { cardVisualEvent: G.cardVisualEvent } : {}),
        turn: G.turn,
        activePlayerId: ctx?.currentPlayer == null ? null : String(ctx.currentPlayer),
        selectedCellId: Number.isInteger(selectedCellId) && selectedCellId >= 0 && selectedCellId < 53 && (!G.activeCellIds || G.activeCellIds.includes(selectedCellId))
            ? selectedCellId : null,
    }
}
