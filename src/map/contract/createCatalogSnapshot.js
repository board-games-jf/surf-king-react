import { BOARD_LAYOUT } from '../layout/boardLayout'

// Public, isolated visual snapshot: not an authoritative match state.
export function createCatalogSnapshot(catalog, selectedCellId = null) {
  return {
    cells: BOARD_LAYOUT.map(({ id }) => ({
      id,
      obstacleType: catalog.obstacles[id] || null,
      remainingTurns: null,
    })),
    players: Object.entries(catalog.surfers)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([id, cellId]) => ({ id, cellId, fallen: catalog.fallen?.[id] === true })),
    turn: 0,
    activePlayerId: null,
    selectedCellId: Number.isInteger(selectedCellId) && selectedCellId >= 0 && selectedCellId < BOARD_LAYOUT.length
      ? selectedCellId : null,
    maneuverDestinations: [],
  }
}
