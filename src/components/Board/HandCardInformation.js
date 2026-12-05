import React, { useEffect, useState } from 'react'
import R1Card from './R1Card'
import CloseButton from './CloseButton'
import { VisualCardExplanation } from './r1FeedbackVisuals'

const cardKey = (card, index) => card.id == null ? 'slot:' + index + ':' + card.Name : 'id:' + card.id

// Inspection is presentation-only and scoped to the current private seat.
export function useHandCardInspection(cards, seat, initialIndex) {
    const [selection, setSelection] = useState(() => Number.isInteger(initialIndex) && cards[initialIndex]
        ? { seat, key: cardKey(cards[initialIndex], initialIndex) } : null)
    const card = selection && selection.seat === seat
        ? cards.find((entry, index) => cardKey(entry, index) === selection.key) : null
    useEffect(() => {
        if (selection && !card) setSelection(null)
    }, [selection, card])
    const inspect = (entry, index) => setSelection({ seat, key: cardKey(entry, index) })
    return { card, inspect, clear: () => setSelection(null),
        isSelected: (entry, index) => !!card && selection.key === cardKey(entry, index) }
}

export default function HandCardInformation({ G, card, describe, onClose, readOnly = false }) {
    if (!card) return null
    return <div className="sk-hand-card-information sk-discard-detail r1-glass" role="status" aria-label="Card information">
        <R1Card name={card.Name} variant="thumbnail"/>
        <div><strong>{card.Name}</strong>
            <VisualCardExplanation G={G} name={card.Name} description={describe?.(card.Name) || 'No effect description available for this card.'}/>
            {readOnly && <small>Read only · No card will be played.</small>}
        </div>
        <CloseButton label="Close card information" onClick={onClose}/>
    </div>
}
