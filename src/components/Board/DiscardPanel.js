import React, { useEffect, useState } from 'react'
import R1Card from './R1Card'
import CloseButton from './CloseButton'
import { VisualCardExplanation } from './r1FeedbackVisuals'

// Only the public discard pile is supplied. Selection never dispatches a move
// or reads the acting player's hand, and is invalidated after a reshuffle.
export default function DiscardPanel({ G, cards, describe, onClose }) {
    const [selection, setSelection] = useState(null)
    const entries = cards.map((card, index) => ({
        card, key: card.id == null ? 'slot:' + index + ':' + card.Name : 'id:' + card.id,
    })).reverse()
    const selected = selection && cards.length >= selection.count
        ? entries.find(entry => entry.key === selection.key) : null
    const selectedKey = selected?.key
    useEffect(() => {
        if (selection && !selectedKey) setSelection(null)
    }, [selection, selectedKey])

    return <div className="r1-discard-list r1-glass sk-discard-panel" role="group" aria-label="Discarded cards"
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
        <div className="r1-discard-list-header">
            <strong>Discarded cards</strong>
            <span className="sk-discard-count">{cards.length}</span>
            <CloseButton label="Close discarded cards" onClick={onClose}/>
        </div>
        <div className="r1-discard-cards">
            {entries.map(({ card, key }) => <R1Card interactive key={key} className="r1-discard-card"
                name={card.Name} aria-label={'Inspect discarded ' + card.Name} aria-pressed={selectedKey === key}
                onClick={() => setSelection({ key, count: cards.length })}/>)}
            {!entries.length && <span>No discarded cards</span>}
        </div>
        {selected && <div className="sk-discard-detail" role="status" aria-label="Discarded card detail">
            <R1Card name={selected.card.Name} variant="thumbnail"/>
            <div><strong>{selected.card.Name}</strong>
                <VisualCardExplanation G={G} name={selected.card.Name} description={describe(selected.card.Name) || 'No effect description available for this card.'}/>
                <small>Discarded · Read only</small>
            </div>
        </div>}
        <small>When the deck is empty, the discard is shuffled on the next draw.</small>
    </div>
}
