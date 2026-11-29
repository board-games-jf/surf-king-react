import { OBSTACLE_TYPES, placeCatalogAsset } from './catalogState'
import { BOARD_LAYOUT } from '../../map/layout/boardLayout'

export function nextStudioSurfer(catalog) {
  return Array.from({ length: 7 }, (_, id) => String(id)).find(id => !(id in catalog.surfers)) ?? null
}

export function studioBoardAction(catalog, cellId, mode, surferId) {
  const result = (next, id, message, accepted = true) => ({ catalog: next, surferId: id, message, accepted })
  if (!Number.isInteger(cellId) || !BOARD_LAYOUT[cellId]) return result(catalog, surferId, 'Choose a valid hex.', false)
  const occupants = Object.keys(catalog.surfers).filter(id => catalog.surfers[id] === cellId)
  const occupied = occupants.length > 0 || !!catalog.obstacles[cellId]
  if (mode === 'select') {
    const id = occupants.includes(surferId) ? surferId : occupants[0]
    return result(catalog, id ?? surferId, id === undefined ? (catalog.obstacles[cellId] || 'Empty hex') + ' selected.' : 'Surfer ' + (Number(id) + 1) + ' selected.')
  }
  if (mode === 'add') {
    const id = nextStudioSurfer(catalog)
    if (id === null || occupied) return result(catalog, surferId, id === null ? 'All seven identities are in use.' : 'Choose an empty hex.', false)
    return result(placeCatalogAsset(catalog, cellId, 'Surfer', id), id, 'Surfer ' + (Number(id) + 1) + ' added.')
  }
  if (mode === 'move') {
    if (!(surferId in catalog.surfers)) return result(catalog, surferId, 'Select a surfer first.', false)
    const next = placeCatalogAsset(catalog, cellId, 'Surfer', surferId)
    if (next === catalog) return result(catalog, surferId, 'Choose a hex with room for the surfer.', false)
    return result(next, surferId, 'Surfer ' + (Number(surferId) + 1) + ' moved.')
  }
  if (mode.startsWith('obstacle:')) {
    const type = mode.slice(9)
    if (!OBSTACLE_TYPES.includes(type) || occupied) return result(catalog, surferId, 'Choose an empty hex for the obstacle.', false)
    return result(placeCatalogAsset(catalog, cellId, type), surferId, type + ' placed. Play its animation when ready.')
  }
  if (mode === 'erase') {
    const next = placeCatalogAsset(catalog, cellId, 'Erase')
    return result(next, surferId in next.surfers ? surferId : Object.keys(next.surfers)[0] ?? surferId, 'Hex cleared.')
  }
  return result(catalog, surferId, 'Choose an action.', false)
}
