import React, { useEffect, useState } from 'react'
import intl from 'react-intl-universal'
import PanelHeader from './PanelHeader'
import { surfboardDisclosure } from './surfboardPresentation'
import PlayerSidebar from './PlayerSidebar'
import MatchHud from './MatchHud'
import PlayerControlDock, { useSurfboardHud } from './PlayerControlDock'
import DiscardPanel from './DiscardPanel'
import { describeClassicCard } from './classicCardDescriptions'
import { useViewerHand, ViewerHand, ViewerHandToggle, HandInventoryToggle } from './ViewerHand'
import useNewCards from './useNewCards'
import RoundStatus from './RoundStatus'
import R1Card from './R1Card'
import HandCardInformation, { useHandCardInspection } from './HandCardInformation'
import { FeedbackIcon } from './r1FeedbackVisuals'
import SurfboardDiceIcon from './SurfboardDiceIcon'
import DiceComparison from './DiceComparison'
import { editionWinner, classicCardOptions } from '../../game/editionPresentation'

// Classic keeps its original phase/dispatch semantics; only the presentation is shared.
export default function ClassicControls({ G, ctx, moves, selection, onCancel, onCard, onPass, onFocusPlayer, targetHighlight, botTurn = false, controllers, mobileEventFeedback, rollingDrop = false, diceTray, tabletopResults = false, victoryPending = false, viewerPlayerId, initialHandOpen, initialInspectionIndex, showMatchChrome = true, viewSettings }) {
    const [discardOpen, setDiscardOpen] = useState(false)
    const [activeHandHidden, setActiveHandHidden] = useState(initialHandOpen === false)
    const surfboard = useSurfboardHud()
    const viewerHand = useViewerHand(G, ctx, controllers, viewerPlayerId, botTurn, rollingDrop, initialHandOpen === true)
    const newCards = useNewCards(G.players)
    const player = G.players[ctx.currentPlayer]
    const inspection = useHandCardInspection(viewerHand.canAct ? player.cards : [], viewerHand.id)
    const winner = editionWinner(G)
    const [dismissedDice, setDismissedDice] = useState(null)
    const diceKey = [ctx.currentPlayer, ctx.turn, G.turn, G.combatVisualEvent?.id, G.atkDices?.join(','), G.defDices?.join(',')].join(':')
    const hasDice = !!G.atkDices?.length
    const [inspectedDice, setInspectedDice] = useState(null)
    const panel = surfboard ? surfboardDisclosure({
        rolling: rollingDrop, selection: viewerHand.canAct && !!selection, result: hasDice && dismissedDice !== diceKey && (!tabletopResults || inspectedDice === diceKey),
        cards: viewerHand.canAct ? player.cards.length > 0 && !activeHandHidden : viewerHand.open,
    }) : null
    const activeHandOpen = viewerHand.canAct && player.cards.length > 0 && !activeHandHidden && !selection &&
        (!surfboard || panel === 'cards')
    const closeViewerHand = viewerHand.close
    useEffect(() => {
        if (!surfboard || !['rolling', 'result', 'selection'].includes(panel)) return
        setActiveHandHidden(true)
        closeViewerHand()
    }, [surfboard, panel, closeViewerHand])
    const displayedViewerHand = surfboard ? {
        ...viewerHand, open: panel === 'cards' && viewerHand.open,
        toggle: () => { if (!rollingDrop) { setDismissedDice(diceKey); viewerHand.toggle() } },
    } : viewerHand
    const canPlay = winner == null && ctx.phase !== 'phaseA' && G.currentMove === 'use_card'
    const phaseLabel = { use_card: 'Play a card or skip', drop_in: 'Drop In or skip', maneuver: 'Choose a destination' }[G.currentMove]
    const piles = <span className="sk-classic-piles"><FeedbackIcon kind="cards"/> Deck {G.deck.length}
                        <button type="button" className="sk-classic-discard-toggle" aria-expanded={discardOpen}
                            aria-label={'Discard ' + G.discardedCards.length} onClick={() => setDiscardOpen(value => !value)}>
                            Discard {G.discardedCards.length}
                        </button>
                    </span>
    const combat = G.combatVisualEvent
    // Classic snapshots predating public combat events keep neutral faces, including zero.
    const recorded = combat && ['attackerDice','defenderDice'].every((key,i) => Array.isArray(combat[key]) &&
        combat[key].join(',') === (i === 0 ? G.atkDices : G.defDices)?.join(',')) ? combat : null
    const dice = !rollingDrop && !!G.atkDices?.length && <div className="sk-classic-dice">
        {surfboard ? <><span className="r1-sr-only">{intl.get('ui.visual.attacker').d('Attacker')} {G.atkDices.join(' · ')} / {intl.get('ui.visual.defender').d('Defender')} {G.defDices.join(' · ')}</span>
            <DiceComparison attackDice={G.atkDices} defenseDice={G.defDices} result={recorded}
                attackerId={recorded?.attackerId} defenderId={recorded?.defenderId} density="full"/></> :
            <><FeedbackIcon kind="dice"/> Attacker {G.atkDices.join(' · ')} / Defender {G.defDices.join(' · ')}</>}
    </div>
    const diceLabel = intl.get('ui.hud.diceResult').d('Dice result')
    const skipLabel = surfboard ? intl.get('ui.hud.skip').d('Skip') : 'Skip'
    const diceDetail = panel === 'result' && <div className="sk-classic-dice-result">
        <PanelHeader title={diceLabel} closeLabel={intl.get('ui.hud.closeDiceResult').d('Close dice result')}
            onClose={() => setDismissedDice(diceKey)}/>
        {dice}
    </div>
    const diceButton = surfboard && hasDice && !rollingDrop && !selection && <button type="button"
        className="r1-reopen-dice" aria-label={diceLabel} title={diceLabel} aria-expanded={panel === 'result'}
        onClick={() => { inspection.clear(); setActiveHandHidden(true); closeViewerHand(); setInspectedDice(diceKey); setDismissedDice(panel === 'result' ? diceKey : null) }}>
        <SurfboardDiceIcon/>
    </button>
    return <>
        {showMatchChrome && <div className="r1-floating-hud sk-classic-sidebar">
            <MatchHud G={G} ctx={ctx} viewSettings={viewSettings} round={<RoundStatus G={G} ctx={ctx}/>} players={<PlayerSidebar G={G} ctx={ctx} viewerPlayerId={surfboard ? viewerHand.id : undefined} onFocusPlayer={onFocusPlayer} controllers={controllers} targetPlayerIds={targetHighlight?.playerIds || []}/>} event={mobileEventFeedback}/>
        </div>}
        <section className="surf-hud sk-classic-controls" aria-label="Match controls">
            {rollingDrop && <div className="sk-dice-input-shield" data-bot-turn={botTurn} role="status" aria-label="Rolling dice"/>}
            {diceTray}
            {winner == null && <ViewerHand G={surfboard ? G : undefined} hand={displayedViewerHand} initialInspectionIndex={initialInspectionIndex} newCards={newCards} describe={describeClassicCard}/>}
            {viewerHand.canAct && winner == null && !selection && (!surfboard || activeHandOpen) && <>
                <HandCardInformation G={surfboard ? G : undefined} card={inspection.card} describe={describeClassicCard} onClose={inspection.clear}/>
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
            {discardOpen && <DiscardPanel G={surfboard ? G : undefined} cards={G.discardedCards} describe={describeClassicCard}
                onClose={() => setDiscardOpen(false)}/>}
            {surfboard && showMatchChrome && <div className="sk-classic-public-controls">{piles}</div>}
            <PlayerControlDock G={G} ctx={ctx} controllers={controllers} viewerPlayerId={viewerHand.id}
                showCardCount={surfboard || !viewerHand.readOnly || winner != null}
                finish={surfboard && viewerHand.canAct && !selection && winner == null && ctx.phase !== 'phaseA' && typeof moves.pass === 'function' &&
                    <button type="button" className="sk-turn-pass-icon" aria-label={skipLabel} title={skipLabel} onClick={onPass}><FeedbackIcon kind="endTurn"/></button>}
                compact={surfboard && !viewerHand.canAct && winner == null && !diceButton}
                details={surfboard ? diceDetail : null}
                inventory={surfboard && winner == null && (!rollingDrop || !viewerHand.player?.cards.length) ? (viewerHand.readOnly ? <ViewerHandToggle hand={displayedViewerHand} compact/> :
                    viewerHand.canAct ? (selection && player.cards.length > 0 ? null : <HandInventoryToggle count={player.cards.length} open={activeHandOpen} compact
                        onToggle={() => { inspection.clear(); setDismissedDice(diceKey); setActiveHandHidden(activeHandOpen) }}/>) : null) : null}>
                {!surfboard && winner == null && <ViewerHandToggle hand={viewerHand}/>}

                <div className="surf-turn">
                    {(!surfboard || winner != null || String(viewerHand.id) === String(ctx.currentPlayer)) && <strong aria-live="polite">{winner != null ? (victoryPending ? 'Match finished' : 'Player ' + (winner + 1) + ' wins!') :
                        (surfboard ? '' : 'Player ' + (player.position + 1) + ' · ') + (selection ? 'Choose and confirm a hex for ' + selection.card.Name : phaseLabel)}</strong>}
                    {!surfboard && showMatchChrome && piles}
                    {diceButton}
                    {viewerHand.canAct && (selection ? <button type="button" onClick={onCancel}>Cancel</button> :
                        !surfboard && winner == null && ctx.phase !== 'phaseA' && typeof moves.pass === 'function' && <button type="button" onClick={onPass}>Skip</button>)}
                </div>
                {!surfboard && dice}
            </PlayerControlDock>
        </section>
    </>
}
