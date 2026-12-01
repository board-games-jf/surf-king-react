// Presentation-only finish markers. Old Dynamic masks and the full reference
// board retain their existing visuals. The engine is authoritative for movement.
export const FINISH_POST_OFFSETS = [
    { x: -.78, z: .52 },
    { x: .78, z: .52 },
]

export function hasFinishGate(cellId, activeCellIds) {
    return Number.isInteger(cellId) && cellId >= 49 && cellId <= 52 &&
        !!activeCellIds?.includes(cellId) && activeCellIds.includes(cellId - 7) &&
        !activeCellIds.some(id => id >= 46 && id <= 48)
}
