import { act, renderHook } from '@testing-library/react'
import useNewCards from './useNewCards'

test('marks only cards received after the initial hand, including other seats and duplicate Classic cards', () => {
    const first = { 0: { cards: [{ id: 1, Name: 'Island' }] }, 1: { cards: [{ Name: 'Stone' }] } }
    const { result, rerender } = renderHook(({ players }) => useNewCards(players), { initialProps: { players: first } })
    expect(result.current.isNew(0, first[0].cards, 0)).toBe(false)
    const next = { 0: { cards: [...first[0].cards, { id: 2, Name: 'Island' }] },
        1: { cards: [...first[1].cards, { Name: 'Stone' }, { Name: 'Storm' }] } }
    rerender({ players: next })
    expect(result.current.isNew(0, next[0].cards, 0)).toBe(false)
    expect(result.current.isNew(0, next[0].cards, 1)).toBe(true)
    expect(result.current.isNew(1, next[1].cards, 0)).toBe(false)
    expect(result.current.isNew(1, next[1].cards, 1)).toBe(true)
    expect(result.current.isNew(1, next[1].cards, 2)).toBe(true)
    act(() => result.current.acknowledge(1, next[1].cards, 1))
    expect(result.current.isNew(1, next[1].cards, 1)).toBe(false)
    expect(result.current.isNew(1, next[1].cards, 2)).toBe(true)
    const removed = { ...next, 0: { cards: [next[0].cards[0]] } }
    rerender({ players: removed })
    expect(result.current.isNew(0, removed[0].cards, 0)).toBe(false)
})
