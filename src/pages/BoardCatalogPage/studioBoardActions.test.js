import { createBoardCatalog } from './catalogState'
import { studioBoardAction, nextStudioSurfer } from './studioBoardActions'

test('select, add and move are distinct and preserve existing surfers', () => {
  const original = createBoardCatalog()
  const selected = studioBoardAction(original, 51, 'select', '0')
  expect(selected.surferId).toBe('1')
  expect(selected.catalog).toBe(original)
  const add = studioBoardAction(original, 2, 'add', '1')
  expect(add.surferId).toBe('2')
  expect(add.catalog.surfers).toEqual({ '0': 1, '1': 51, '2': 2 })
  const move = studioBoardAction(add.catalog, 3, 'move', '2')
  expect(move.catalog.surfers).toEqual({ '0': 1, '1': 51, '2': 3 })
  expect(nextStudioSurfer(move.catalog)).toBe('3')
})
test('invalid placement preserves board and keeps action pending', () => {
  const catalog = createBoardCatalog()
  for (const mode of ['add', 'obstacle:Stone']) {
    const action = studioBoardAction(catalog, 1, mode, '0')
    expect(action.accepted).toBe(false)
    expect(action.catalog).toBe(catalog)
  }
  expect(studioBoardAction(catalog, 2, 'obstacle:Stone', '0').catalog.obstacles[2]).toBe('Stone')
})
