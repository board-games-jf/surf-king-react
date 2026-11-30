import { useEffect, useRef, useState } from 'react'

// Classic card copies have no individual ID, so identical copies are counted.
const cardKey = card => card.id == null ? 'name:' + card.Name : 'id:' + card.id
const counts = cards => cards.reduce((result, card) => {
    const key = cardKey(card)
    result[key] = (result[key] || 0) + 1
    return result
}, {})

export default function useNewCards(players) {
    const previous = useRef(null)
    const [marks, setMarks] = useState({})
    const fingerprint = JSON.stringify(Object.fromEntries(Object.entries(players).map(([id, player]) => [id, counts(player.cards)])))
    useEffect(() => {
        const hands = JSON.parse(fingerprint)
        const previousHands = previous.current
        if (previousHands) {
            setMarks(current => Object.fromEntries(Object.entries(hands).map(([id, hand]) => {
                const before = previousHands[id] || hand
                const prior = current[id] || {}
                const next = Object.fromEntries(Object.entries(hand).map(([key, count]) => [key,
                    Math.min(count, (prior[key] || 0) + Math.max(0, count - (before[key] || 0)))]))
                return [id, next]
            })))
        }
        previous.current = hands
    }, [fingerprint])
    const isNew = (id, cards, index) => {
        const key = cardKey(cards[index])
        const later = cards.slice(index + 1).filter(card => cardKey(card) === key).length
        return later < (marks[id]?.[key] || 0)
    }
    const acknowledge = (id, cards, index) => {
        if (!isNew(id, cards, index)) return
        const key = cardKey(cards[index])
        setMarks(current => ({ ...current, [id]: { ...current[id], [key]: Math.max(0, current[id][key] - 1) } }))
    }
    return { isNew, acknowledge }
}
