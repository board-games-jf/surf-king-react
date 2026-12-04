import React, { useState } from 'react'
import PlayerSidebar from './PlayerSidebar'
import PlayerHud from './PlayerHud'
import PlayerControlDock, { useSurfboardHud } from './PlayerControlDock'
import DiscardPanel from './DiscardPanel'
import { describeClassicCard } from './classicCardDescriptions'
import { useViewerHand, ViewerHand, ViewerHandToggle, HandInventoryToggle } from './ViewerHand'
import useNewCards from './useNewCards'
import RoundStatus from './RoundStatus'
import R1Card from './R1Card'
import HandCardInformation, { useHandCardInspection } from './HandCardInformation'
import { FeedbackIcon } from './r1FeedbackVisuals'
import { editionWinner, classicCardOptions } from '../../game/editionPresentation'

// Classic keeps its original phase/dispatch semantics; only the presentation is shared.
export default function ClassicControls({ G, ctx, moves, selection, onCancel, onCard, onPass, onFocusPlayer, targetHighlight, botTurn = false, controllers, mobileEventFeedback, rollingDrop = false, diceTray, victoryPending = false, viewerPlayerId, initialHandOpen, initialInspectionIndex }) {
    const [discardOpen, setDiscardOpen] = useState(false)
    const [activeHandHidden, setActiveHandHidden] = useState(initialHandOpen === false)
    const surfboard = useSurfboardHud()
    const viewerHand = useViewerHand(G, ctx, controllers, viewerPlayerId, botTurn, rollingDrop, initialHandOpen === true)
    const newCards = useNewCards(G.players)
    const player = G.players[ctx.currentPlayer]
    const inspection = useHandCardInspection(viewerHand.canAct ? player.cards : [], viewerHand.id)
    const winner = editionWinner(G)
    const activeHandOpen = viewerHand.canAct && player.cards.length > 0 && !activeHandHidden && !selection
    const canPlay = winner == null && ctx.phase !== 'phaseA' && G.currentMove === 'use_card'
    const phaseLabel = { use_card: 'Play a card or skip', drop_in: 'Drop In or skip', maneuver: 'Choose a destination' }[G.currentMove]
    const piles = <span className="sk-classic-piles"><FeedbackIcon kind="cards"/> Deck {G.deck.length}
                        <button type="button" className="sk-classic-discard-toggle" aria-expanded={discardOpen}
                            aria-label={'Discard ' + G.discardedCards.length} onClick={() => setDiscardOpen(value => !value)}>
                            Discard {G.discardedCards.length}
                        </button>
                    </span>
    const dice = !rollingDrop && !!G.atkDices?.length && <div className="sk-classic-dice"><FeedbackIcon kind="dice"/> Attacker {G.atkDices.join(' · ')} / Defender {G.defDices.join(' · ')}</div>
    return <>
        <div className="r1-floating-hud sk-classic-sidebar">
            <PlayerHud G={G} ctx={ctx} round={<RoundStatus G={G} ctx={ctx}/>} players={<PlayerSidebar G={G} ctx={ctx} viewerPlayerId={surfboard ? viewerHand.id : undefined} onFocusPlayer={onFocusPlayer} controllers={controllers} targetPlayerIds={targetHighlight?.playerIds || []}/>} event={mobileEventFeedback}/>
        </div>
        <section className="surf-hud sk-classic-controls" aria-label="Match controls">
            {rollingDrop && <div className="sk-dice-input-shield" data-bot-turn={botTurn} role="status" aria-label="Rolling dice"/>}
            {diceTray}
            {winner == null && <ViewerHand hand={viewerHand} initialInspectionIndex={initialInspectionIndex} newCards={newCards} describe={describeClassicCard}/>}
            {viewerHand.canAct && winner == null && !selection && (!surfboard || activeHandOpen) && <>
                <HandCardInformation card={inspection.card} describe={describeClassicCard} onClose={inspection.clear}/>
                <div className="sk-classic-hand" aria-label="Current player's hand"
                    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); inspection.clear() } }}>
                {player.cards.map((card, index) => {
                    const active = player.activeCard.find(c => c.Name === card.Name && c.CellPosition === card.CellPosition)
                    const available = canPlay && classicCardOptions(G, ctx, index).available
                    return <div className="sk-classic-card-entry" key={index} onMouseEnter={() => inspection.inspect(card, index)}>
                        <R1Card name={card.Name} interactive disabled={!available}
                        aria-label={card.Name} onFocus={() => inspection.inspect(card, index)}
                        data-new-card={newCards.isNew(ctx.currentPlayer, player.cards, index) || undefined}
                        onClick={() => { newCards.acknowledge(ctx.currentPlayer, player.cards, index); inspection.clear(); onCard(card, index) }} className="sk-classic-card">
                        {newCards.isNew(ctx.currentPlayer, player.cards, index) && <span className="r1-new-card-badge">New</span>}
                        {active?.RemaningTurn > 0 && <small className="sk-classic-card-duration">{active.RemaningTurn}</small>}
                        </R1Card>
                        <button type="button" className="sk-classic-card-info" aria-label={'Inspect ' + card.Name}
                            aria-pressed={inspection.isSelected(card, index)} onFocus={() => inspection.inspect(card, index)}
                            onClick={() => { newCards.acknowledge(ctx.currentPlayer, player.cards, index); inspection.inspect(card, index) }}>Info</button>
                    </div>
                })}
            </div></>}
            {discardOpen && <DiscardPanel cards={G.discardedCards} describe={describeClassicCard}
                onClose={() => setDiscardOpen(false)}/>}
            {surfboard && <div className="sk-classic-public-controls">{piles}{dice}</div>}
            <PlayerControlDock G={G} ctx={ctx} controllers={controllers} viewerPlayerId={viewerHand.id}
                showCardCount={!viewerHand.readOnly || winner != null}
                compact={surfboard && !viewerHand.canAct && winner == null}
                inventory={surfboard && winner == null ? (viewerHand.readOnly ? <ViewerHandToggle hand={viewerHand}/> :
                    viewerHand.canAct ? <HandInventoryToggle count={player.cards.length} open={activeHandOpen} disabled={!!selection}
                        onToggle={() => { inspection.clear(); setActiveHandHidden(value => !value) }}/> : null) : null}>
                {!surfboard && winner == null && <ViewerHandToggle hand={viewerHand}/>}

                <div className="surf-turn">
                    {(!surfboard || winner != null || String(viewerHand.id) === String(ctx.currentPlayer)) && <strong aria-live="polite">{winner != null ? (victoryPending ? 'Match finished' : 'Player ' + (winner + 1) + ' wins!') :
                        (surfboard ? '' : 'Player ' + (player.position + 1) + ' · ') + (selection ? 'Choose and confirm a hex for ' + selection.card.Name : phaseLabel)}</strong>}
                    {!surfboard && piles}
                    {viewerHand.canAct && (selection ? <button type="button" onClick={onCancel}>Cancel</button> :
                        winner == null && ctx.phase !== 'phaseA' && typeof moves.pass === 'function' && <button type="button" onClick={onPass}>Skip</button>)}
                </div>
                {!surfboard && dice}
            </PlayerControlDock>
        </section>
    </>
}
