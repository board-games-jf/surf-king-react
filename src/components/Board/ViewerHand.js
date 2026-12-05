import React, { useCallback, useEffect, useRef, useState } from 'react'
import R1Card from './R1Card'
import HandCardInformation, { useHandCardInspection } from './HandCardInformation'
import Chevron from '../Icons/Chevron'
import HandInventoryIcon from './HandInventoryIcon'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import { controllerFor, isBot } from '../../game/bots/controllers'

// Private presentation follows the viewer, never the acting opponent. A
// read-only hand contains no move, target-selection or preview callbacks.
export function useViewerHand(G, ctx, controllers, viewerPlayerId, botTurn, actionsLocked = false, initialOpen = false) {
    const candidate = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const active = candidate != null && String(candidate) === String(ctx.currentPlayer)
    const id = candidate != null && G.players[candidate] && !isBot(controllerFor(controllers, candidate)) &&
        !(botTurn && active) ? Number(candidate) : null
    const [openSeat, setOpenSeat] = useState(() => initialOpen ? id : null)
    const close = useCallback(() => setOpenSeat(null), [])
    const previousSeat = useRef(id)
    useEffect(() => {
        if (previousSeat.current !== id) {
            previousSeat.current = id
            setOpenSeat(null)
        }
    }, [id])
    const player = id == null ? null : G.players[id]
    const readOnly = !!player && (!active || botTurn || actionsLocked)
    const open = readOnly && player.cards.length > 0 && openSeat === id
    return { id, player, readOnly, open, close, canAct: !!player && active && !botTurn && !actionsLocked,
        toggle: () => { if (player?.cards.length) setOpenSeat(value => value === id ? null : id) } }
}

export function ViewerHandToggle({ hand, cap, compact = false }) {
    if (!hand.readOnly) return null
    return <HandInventoryToggle count={hand.player.cards.length} cap={cap} open={hand.open} onToggle={hand.toggle} readOnly compact={compact}/>
}

export function HandInventoryToggle({ count, cap, open, onToggle, readOnly = false, disabled = false, compact = false }) {
    const expanded = count > 0 && open
    return <button type="button" className="r1-hand-toggle sk-viewer-hand-toggle" disabled={count === 0 || disabled} aria-expanded={expanded}
        aria-label={expanded ? 'Hide cards' : 'Show cards'}
        title={compact && readOnly && expanded ? undefined : expanded ? 'Hide cards' : 'Show cards'} onClick={onToggle}>
        <HandInventoryIcon readOnly={readOnly}/>
        <strong className="sk-compact-control-label">Cards</strong>
        <span className="r1-hand-count">{count}{cap && !compact ? '/' + cap : ''}</span>
        {!compact && <Chevron direction={expanded ? 'down' : 'up'}/>}
    </button>
}

export function ViewerHand({ G, hand, describe, newCards, initialInspectionIndex }) {
    if (!hand.open) return null
    return <InspectableViewerHand G={G} key={hand.id} hand={hand} describe={describe} newCards={newCards} initialInspectionIndex={initialInspectionIndex}/>
}

function InspectableViewerHand({ G, hand, describe, newCards, initialInspectionIndex }) {
    const inspection = useHandCardInspection(hand.player.cards, hand.id, initialInspectionIndex)
    return <div className="sk-viewer-hand" role="group" aria-label={'Player ' + (hand.id + 1) + ' hand'}
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); inspection.clear() } }}>
        <HandCardInformation G={G} card={inspection.card} describe={describe} onClose={inspection.clear} readOnly/>
        <div className="sk-viewer-hand-cards">
            {hand.player.cards.map((card, index) => <R1Card key={card.id ?? index} name={card.Name} interactive
                className="sk-readonly-card" aria-label={'Inspect ' + card.Name} aria-pressed={inspection.isSelected(card, index)}
                data-new-card={newCards?.isNew(hand.id, hand.player.cards, index) || undefined}
                description={describe?.(card.Name)} onMouseEnter={() => inspection.inspect(card, index)}
                onFocus={() => inspection.inspect(card, index)} onClick={() => { newCards?.acknowledge(hand.id, hand.player.cards, index); inspection.inspect(card, index) }}>
                {newCards?.isNew(hand.id, hand.player.cards, index) && <span className="r1-new-card-badge">New</span>}
            </R1Card>)}
            {!hand.player.cards.length && <span>No cards in hand</span>}
        </div>
        <small>Read only · You can play cards on your turn.</small>
    </div>
}
