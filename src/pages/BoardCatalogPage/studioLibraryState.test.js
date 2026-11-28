import { STUDIO_GROUPS, filterStudioLibrary, studioSelection } from './studioLibraryState'
import { cardArt } from '../../components/Board/r1CardArt'

test('lists each supported card once and exposes all environment and victory entries', () => {
  const cards = STUDIO_GROUPS.find(group => group.id === 'cards').items
  expect(cards.filter(item => item.card).map(item => item.card).sort()).toEqual(Object.keys(cardArt).sort())
  expect(STUDIO_GROUPS.find(group => group.id === 'environment').items).toHaveLength(5)
  expect(STUDIO_GROUPS.find(group => group.id === 'victory').items).toHaveLength(5)
  const ids = STUDIO_GROUPS.flatMap(group => group.items.map(item => item.id))
  expect(new Set(ids).size).toBe(ids.length)
  expect(STUDIO_GROUPS.map(group => group.id)).toEqual(['surfer', 'cards', 'environment', 'victory'])
  expect(cards.filter(item => !item.card).map(item => item.id)).toEqual(['card-hand'])
})
test('search finds effects across categories and clears to the selected category', () => {
  expect(filterStudioLibrary('  CYCLONE  ', 'surfer-idle').map(group => group.id)).toEqual(['cards','environment'])
  expect(filterStudioLibrary('victory', 'card-sunburn')[0].items).toHaveLength(5)
  expect(filterStudioLibrary('zzzz', 'surfer-idle')).toEqual([])
  expect(filterStudioLibrary('', 'victory-wave')[0].id).toBe('victory')
  expect(studioSelection('invalid').id).toBe('surfer-idle')
})
