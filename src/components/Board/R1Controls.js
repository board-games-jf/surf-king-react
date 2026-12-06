import { hexNumber } from '../../map/layout/hexNumber'
import React, { useEffect, useId, useRef, useState } from 'react'
import intl from 'react-intl-universal'
import { surfboardDisclosure } from './surfboardPresentation'
import './R1Hud.css'
import PlayerIcon from './PlayerIcon'
import PlayerSidebar from './PlayerSidebar'
import MatchHud from './MatchHud'
import PlayerControlDock, { useSurfboardHud } from './PlayerControlDock'
import DiscardPanel from './DiscardPanel'
import { useViewerHand, ViewerHand, ViewerHandToggle } from './ViewerHand'
import useNewCards from './useNewCards'
import Chevron from '../Icons/Chevron'
import {
    r1PlayerCard,
    r1CardPlayable,
    r1DropPlayerTargets,
    r1MoveTargets,
    DROP_IN_RANGE,
    r1AttackUnavailableReason,
    r1MaxAttackDice,
    MAX_ENERGY,
} from '../../game/r1/SurfKingR1'
import { HexBadge, CardEffects, FeedbackIcon, VisualCardExplanation, VisualReason, visualText } from './r1FeedbackVisuals'
import { getR1CardFeedback } from './r1CardFeedback'
import DropInAdvantage from './DropInAdvantage'
import PanelHeader from './PanelHeader'
import CloseButton from './CloseButton'
import { getDropInAdvantage } from './r1DropInOdds'
import RoundStatus from './RoundStatus'
import HexInspectionBody from './HexInspectionBody'
import EnergyMeter from './EnergyMeter'
import HandInventoryIcon from './HandInventoryIcon'
import { getCardRailState, CARD_RAIL_LABELS } from './r1HudState'
import { getR1TargetHighlight, r1SelectionTargets, r1SelectionPlayerTargets, r1MandatoryMovement, r1QuickMoveTargets } from './r1TargetHighlight'
import { getTargetHighlightStyle } from '../../map/contract/targetHighlight'
import R1Card from './R1Card'
import R1CardBadges from './R1CardBadges'
import { describeR1Card as describeCard } from './r1CardDescriptions'
import cardBack from '../../assets/cards/r1/cardback-full.webp'
import attackCommandArt from '../../assets/cards/r1/attack-command-reference.webp'
import SurfboardDiceIcon from './SurfboardDiceIcon'
import DiceFace from './DiceFace'

export { default as HexInspectionBody } from './HexInspectionBody'

export { r1SelectionTargets } from './r1TargetHighlight'

export { default as PlayerIcon } from './PlayerIcon'


function getDropResultPresentation(result, players) {
    if (!result || !Number.isInteger(result.attackerLoss) || !Number.isInteger(result.defenderLoss))
        return { title: 'Roll result', tone: 'neutral' }
    const { defenderId, attackerLoss, defenderLoss } = result
    if (defenderLoss > 0 && players[defenderId]?.energy === 0)
        return { title: 'Knockdown!', tone: 'win' }
    if (attackerLoss && defenderLoss) return { title: 'Trading blows!', tone: 'neutral' }
    if (attackerLoss) return { title: 'Attacker hit!', tone: 'loss' }
    if (defenderLoss) return { title: 'Defender hit!', tone: 'win' }
    return { title: 'Stand-off!', tone: 'neutral' }
}

function getDicePairs(attackDice, defenseDice, resolved) {
    // Preserve the actual outcomes of older local history snapshots with free ties.
    const strictLosses = attackDice.filter((die, i) => defenseDice[i] != null && die < defenseDice[i]).length
    const tiesCostEnergy = !resolved || resolved.attackerLoss > strictLosses
    return Array.from({ length: Math.max(attackDice.length, defenseDice.length) }, (_, i) => {
        const attack = attackDice[i], defense = defenseDice[i]
        const tied = attack != null && defense != null && attack === defense
        const result = attack == null || defense == null ? 'unpaired' : tied && !tiesCostEnergy ? 'tie' : attack > defense ? 'win' : 'loss'
        const label = tied && tiesCostEnergy ? 'Tie — defender wins, Attacker −1' :
            { unpaired: 'Unpaired', tie: 'Tie', win: 'Defender −1', loss: 'Attacker −1' }[result]
        return {
            attack, defense, result, tied,
            label: (attack == null ? 'No attacker die' : 'Attacker ' + attack) + ', ' +
                (defense == null ? 'no defender die' : 'defender ' + defense) + ', ' + label,
        }
    })
}

function canReopenDice(hasResult, showDice, rolling, selection, attackerId, currentPlayer) {
    return Boolean(hasResult && !showDice && !rolling && !selection && attackerId === Number(currentPlayer))
}

function DiceChoices({ attackerEnergy, defenderEnergy, maxDice, selected, onSelect, scope }) {
    return (
        <>
            <div className="r1-dice-options r1-shared-dice-choices">
                {Array.from({ length: maxDice }, (_, i) => i + 1).map((count) => {
                    const odds = getDropInAdvantage(attackerEnergy, defenderEnergy, count)
                    if (!odds) return null
                    const label = count === 1 ? '1 die' : count + ' dice'
                    const descriptionId = 'r1-dice-loss-' + scope + '-' + count
                    return (
                        <button
                            type="button"
                            className="r1-dice-button"
                            key={count}
                            aria-label={label}
                            aria-describedby={descriptionId}
                            aria-pressed={selected === count}
                            data-advantage={odds.tone}
                            onClick={() => onSelect(count)}
                        >
                            <span className="r1-dice-option-faces" aria-hidden="true">
                                {Array.from({ length: count }, (_, i) => (
                                    <span className="r1-dice-option-face" key={i} />
                                ))}
                            </span>
                            <span>{label}</span>
                            <DropInAdvantage odds={odds} compact />
                            <span className="r1-dice-option-loss" aria-hidden="true">
                                Up to −{odds.maxLoss} <FeedbackIcon kind="energy" />
                            </span>
                            <span className="r1-sr-only" id={descriptionId}>
                                {odds.tone} · Maximum own energy loss: {odds.maxLoss}
                            </span>
                        </button>
                    )
                })}
            </div>
            <small className="r1-odds-assumption">Chance if you keep attacking.</small>
        </>
    )
}

function DropResultDice({ result, players, attackDice, defenseDice, revealFall }) {
    const pairs = getDicePairs(attackDice, defenseDice, result)
    const hasLoss = Boolean(result && (result.attackerLoss || result.defenderLoss))
    return (
        <div className="r1-dice-results" aria-label="Drop In dice results">
            <div className="r1-result-duel" data-has-loss={hasLoss} data-has-players={Boolean(result)}>
                {['Attacker', 'Defender'].map((role) => {
                    const isAttack = role === 'Attacker'
                    const id = isAttack ? result?.attackerId : result?.defenderId
                    const loss = isAttack ? result?.attackerLoss : result?.defenderLoss
                    const otherLoss = isAttack ? result?.defenderLoss : result?.attackerLoss
                    const energy = players[id]?.energy ?? 0
                    return (
                        <div
                            className="r1-dice-side"
                            key={role}
                            data-role={role.toLowerCase()}
                            data-edge={Boolean(result && otherLoss > loss)}
                            aria-label={result ? role + ', Player ' + (id + 1) + ', ' + loss + ' energy lost' : role}
                        >
                            {result && (
                                <div className="r1-result-identity">
                                    <PlayerIcon playerId={id} />
                                    <span className="r1-dice-role" aria-hidden="true">
                                        {role}
                                    </span>
                                    <EnergyMeter energy={energy} cap={MAX_ENERGY} lost={loss} />
                                </div>
                            )}
                            {hasLoss && (
                                <div className="r1-result-consequence">
                                    {!isAttack && loss > 0 && energy === 0 && revealFall ? (
                                        <strong className="r1-dice-energy" data-fell="true">Fell!</strong>
                                    ) : loss > 0 ? (
                                        <strong className="r1-dice-energy" data-loss="true" aria-hidden="true">
                                            <FeedbackIcon kind="energy" />−{loss}
                                        </strong>
                                    ) : (
                                        <span className="r1-no-energy-lost">No energy lost</span>
                                    )}
                                </div>
                            )}
                            {pairs.map((pair, i) => (
                                <div className="r1-result-die-row" key={i} data-result={pair.result}
                                    data-won={isAttack ? pair.result === 'win' : pair.result === 'loss'}>
                                    <DiceFace value={isAttack ? pair.attack : pair.defense}
                                        lost={isAttack ? pair.result === 'loss' : pair.result === 'win'} />
                                </div>
                            ))}
                        </div>
                    )
                })}
                <div className="r1-result-comparisons">
                    {result && <div className="r1-result-identity" aria-hidden="true" />}
                    {hasLoss && <div className="r1-result-consequence" aria-hidden="true" />}
                    {pairs.map((pair, i) => (
                        <div className="r1-result-die-row" key={i} data-result={pair.result}
                            role="img" aria-label={pair.label}>
                            <span className="r1-dice-versus" aria-hidden="true">
                                {pair.result === 'unpaired' ? '' : pair.tied ? '=' : '·'}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

// One card panel owns the effect, next action, and optional target shortcuts.
function CardContextPanel({ G, card, feedback, selected, closable, nextAction, canConfirm, onConfirm, targetButtons, playerTargets, onClose }) {
    const visual = useSurfboardHud()
    const compactPlacement = selected && feedback.kind === 'placement'
    const jumpEndsTurn = feedback.kind === 'jump'
    const placementNotes = {
        Stone: 'Normally damages on first entry, then disappears.',
        Storm: 'Damage on each ordinary entry.',
        Cyclone: 'Redirects on entry; chains other Cyclones.',
        Island: 'Stays in place; restores energy on ordinary entry.',
    }
    return (
        <div className="r1-card-detail r1-glass" data-selected={selected} data-closable={closable} data-visual-layout={visual || undefined} aria-label="Card information" aria-live="polite"
            onKeyDown={(event) => {
                if (closable && event.key === 'Escape') {
                    event.stopPropagation()
                    onClose()
                }
            }}>
            <R1Card name={card.Name} variant="thumbnail" className="r1-inspection-art" />
            <div className="r1-inspection-body">
                <div className="r1-inspection-heading">
                    <strong>{card.Name}</strong>
                    <span className="r1-card-availability" data-playable={feedback.playable}
                        role="img" aria-label={visual ? visualText(feedback.playable?'available':'unavailable') : feedback.playable ? 'Available' : 'Unavailable'}>
                        <FeedbackIcon kind={feedback.playable ? 'active' : 'lock'} />
                    </span>
                </div>
                {visual ? <VisualCardExplanation G={G} name={card.Name} description={describeCard(G,card.Name)} energyChange={feedback.energyChange}/> : <>
                    {compactPlacement && <CardEffects name={card.Name} G={G} />}
                    <p className="r1-card-description">
                        {compactPlacement ? placementNotes[card.Name] || describeCard(G, card.Name) : describeCard(G, card.Name)}
                    </p>
                </>}
                {!visual && jumpEndsTurn && (!selected || !feedback.playable) && (
                    <span className="r1-card-turn-ending">
                        <FeedbackIcon kind="clock" /> Playing this card ends your turn.
                    </span>
                )}
                {feedback.reason && (visual ? <VisualReason reason={feedback.reason}/> :
                    <span className="r1-blocked-reason">
                        <FeedbackIcon kind="blocked" />
                        {feedback.reason}
                    </span>
                )}
                {feedback.playable && (
                    <div className="r1-card-guidance">
                        {!visual && ['Energy x2', 'Lifeguard float'].includes(card.Name) && (
                            <span className="r1-card-target-count">Your energy: {feedback.action}</span>
                        )}
                        {canConfirm ? (
                            <button type="button" className="r1-confirm-card" onClick={onConfirm}>{visual ? visualText('useCard') : 'Use card'}</button>
                        ) : (
                            <span className="r1-card-next-action" data-turn-ending={selected && jumpEndsTurn}>
                                <FeedbackIcon kind={selected && jumpEndsTurn ? 'clock' : 'move'} />
                                {nextAction}
                            </span>
                        )}
                    </div>
                )}
                {targetButtons && (playerTargets ? targetButtons : (
                    <details className="r1-card-hex-picker">
                        <summary className="sk-chevron-summary" aria-label="Choose target hex by number">
                            <FeedbackIcon kind="hex" />
                            <span>Hex list</span>
                            <span className="r1-card-hex-count">{feedback.targets.length}</span>
                            <Chevron />
                        </summary>
                        {targetButtons}
                    </details>
                ))}
            </div>
            {closable && (
                <CloseButton className="r1-inspection-close"
                    label={selected ? 'Deselect card' : 'Close card information'} onClick={onClose} />
            )}
        </div>
    )
}

// Map the existing authoritative reason to localized presentation text; no new legality logic.
function localizedAttackReason(reason) {
    const keys = {
        'Match finished.': 'finished',
        'Complete Surf Current movement first.': 'current',
        'Attacks unlock in round 2.': 'round',
        'Recover before attacking.': 'recover',
        'You have reached the beach.': 'beach',
        'Choose whether to swap positions first.': 'swap',
        'Resolve the discard first.': 'discard',
        'Attack before moving.': 'movement',
        'Drop In requires at least 2 energy.': 'energy',
        'Nearby opponents are fallen or finished.': 'fallen',
        'Nearby standing opponents are protected by Amulet or Hang Loose.': 'protected',
        'Nearby standing opponents are protected by Amulet.': 'amulet',
        'Close the selected card first.': 'selection',
    }
    const distance = reason.match(/^No opponent within (\d+) hexes\.$/)
    if (distance) return intl.get('ui.hud.attackBlocked.range', {n: Number(distance[1])}).d(reason)
    return keys[reason] ? intl.get('ui.hud.attackBlocked.' + keys[reason]).d(reason) : reason
}

export default function R1Controls({
    G,
    ctx,
    moves,
    selection,
    setSelection,
    onTarget,
    rollingDrop = false,
    diceTray,
    lastDropOrigin = null,
    onRepeatDrop = () => {},
    onBackAttack = () => {},
    targetHighlight,
    onPreviewCard = () => {},
    hexFeedback = null,
    pinnedHex = false,
    onClearHex = () => {},
    worldPiles = false,
    terrainNotice = null,
    victoryPending = false,
    discardOpen: externalDiscardOpen,
    onDiscardOpenChange,
    onFocusPlayer = () => {},
    botTurn = false,
    actionsLocked = false,
    controllers,
    mobileEventFeedback,
    viewerPlayerId,
    initialHandOpen,
    initialInspectionIndex,
    initialDiceOpen,
    showMatchChrome = true,
    viewSettings,
}) {
    const surfboard = useSurfboardHud()
    const dockDescriptionId = useId()
    const viewerHand = useViewerHand(G, ctx, controllers, viewerPlayerId, botTurn, actionsLocked, initialHandOpen === true)
    const newCards = useNewCards(G.players)
    const humanActionsBlocked = !viewerHand.canAct
    const player = G.players[ctx.currentPlayer]
    const hand = player
    const targets = r1SelectionTargets(G, ctx, selection, surfboard)
    // Targeting changes the contextual panel, not the available dock slots.
    const dropOverlay = surfboard && selection?.kind === 'drop'
    const moveOverlay = surfboard && selection?.kind === 'move'
    const requiredMovement = surfboard && r1MandatoryMovement(G)
    const availableMovement = r1QuickMoveTargets(G, ctx)
    const finishTargets = surfboard ? r1MoveTargets(G, ctx) : targets
    const highlight = targetHighlight || getR1TargetHighlight(G, ctx, selection, null, surfboard)
    const highlightStyle = getTargetHighlightStyle(highlight.kind)
    const playerTargets = r1SelectionPlayerTargets(G, ctx, selection)
    const dropTargets = r1DropPlayerTargets(G, ctx)
    const dropReason = r1AttackUnavailableReason(G, ctx, DROP_IN_RANGE, dropTargets)
    const dropDisabled = !!dropReason || (!!selection && selection.kind !== 'drop' && !moveOverlay)
    const attackBlocked = dropDisabled && !dropOverlay
    const [revealedAttackReason, setRevealedAttackReason] = useState(null)
    const attackReason = dropReason || (selection && selection.kind !== 'drop' && !moveOverlay ? 'Close the selected card first.' : null)
    const attackReasonText = attackReason ? localizedAttackReason(attackReason) : null
    const maxAttackDice = r1MaxAttackDice(player.energy)
    const selectedDefender =
        selection?.kind === 'drop' && selection.targetPlayerId !== undefined
            ? G.players[selection.targetPlayerId]
            : null
    const selectedCard = selection?.kind === 'card' ? hand.cards[selection.index] : null
    const attacking = selection?.kind === 'drop' || r1PlayerCard(selectedCard?.Name)
    const swapChoice = G.currentMove === 'swap_choice' && G.pendingSwap
    const swapCard = G.currentMove === 'swap_card'
    const conquered = swapCard || G.currentMove === 'swap_attack'
    const showTurnSteps = conquered || ['use_card', 'maneuver', 'current_first', 'current_second'].includes(G.currentMove)
    // Keep an unavailable optional command in its slot, but omit commands outside their phase.
    const attackBelongsToPhase = G.turn > 1 && (conquered || (!G.moved && ['use_card', 'maneuver'].includes(G.currentMove))) && G.winner == null
    const attackReasonKey = [G.turn, ctx.currentPlayer, G.currentMove, attackReason].join(':')
    useEffect(() => { setRevealedAttackReason(null) }, [attackReasonKey, humanActionsBlocked, rollingDrop])
    const cardAvailable =
        ['use_card', 'swap_card', 'recover'].includes(G.currentMove) &&
        hand.cards.some((_, index) => r1CardPlayable(G, ctx, index))
    const recoveryCardIndex = G.currentMove === 'recover'
        ? selectedCard?.Name === 'Lifeguard float' && r1CardPlayable(G, ctx, selection.index)
            ? selection.index
            : hand.cards.findIndex((card, index) => card.Name === 'Lifeguard float' && r1CardPlayable(G, ctx, index))
        : -1
    const cardRailState = getCardRailState(G, ctx, cardAvailable)
    const noMoveAvailable = G.currentMove === 'use_card' && !availableMovement.length
    const keyboardMoves = (surfboard ? moveOverlay || requiredMovement : !selection) ? availableMovement : []
    const canPass =
        conquered ||
        G.currentMove === 'use_card' ||
        (G.currentMove === 'maneuver' && finishTargets.length === 0)
    const winner = G.winner !== null ? G.players[G.winner] : null
    const [dismissedMessage, setDismissedMessage] = useState(null)
    useEffect(() => {
        if (!G.message) return
        setDismissedMessage(null)
        const timer = setTimeout(() => setDismissedMessage(G.message), 3500)
        return () => clearTimeout(timer)
    }, [G.message, G.turn])
    const [repeatDice, setRepeatDice] = useState(null)
    const repeatCount = Math.min(repeatDice ?? maxAttackDice, maxAttackDice)
    const diceKey =
        G.dropResult?.id != null
            ? ['roll', G.turn, ctx.currentPlayer, G.dropResult.id, G.dropResult.attackerId, G.dropResult.defenderId,
                G.atkDices.join(','), G.defDices.join(','), G.dropResult.attackerLoss, G.dropResult.defenderLoss].join(':')
            : ['legacy', G.turn, ctx.currentPlayer, G.atkDices.join(','), G.defDices.join(',')].join(':')
    const [dismissedDice, setDismissedDice] = useState(initialDiceOpen === false ? diceKey : null)
    const hasDice = G.atkDices.length > 0
    const [handHidden, setHandHidden] = useState(initialHandOpen === false)
    const panel = surfboard ? surfboardDisclosure({
        rolling: rollingDrop, mandatory: !!swapChoice, selection: !humanActionsBlocked && !!selection,
        result: hasDice && dismissedDice !== diceKey,
        cards: humanActionsBlocked ? viewerHand.open : !handHidden && hand.cards.length > 0,
    }) : null
    // Card selection belongs to the hand disclosure; only other selections
    // (notably Drop In) replace it with a different contextual panel.
    const cardSelectionPanel = surfboard && panel === 'selection' && !!selectedCard
    const showDice = surfboard ? panel === 'result' : hasDice && dismissedDice !== diceKey
    const reopenAvailable = canReopenDice(
        hasDice && !!G.dropResult, surfboard ? false : showDice, rollingDrop, dropOverlay || moveOverlay ? null : selection, G.dropResult?.attackerId, ctx.currentPlayer
    )
    const closeViewerHand = viewerHand.close
    useEffect(() => {
        if (!surfboard || cardSelectionPanel || !['rolling', 'decision', 'selection', 'result'].includes(panel)) return
        setHandHidden(true)
        closeViewerHand()
    }, [surfboard, panel, cardSelectionPanel, closeViewerHand])
    const displayedViewerHand = surfboard ? {
        ...viewerHand, open: panel === 'cards' && viewerHand.open,
        toggle: () => {
            if (rollingDrop || swapChoice) return
            if (showDice) setDismissedDice(diceKey)
            viewerHand.toggle()
        },
    } : viewerHand
    const [reopenedDice, setReopenedDice] = useState(null)
    const resultAttackerEnergy = G.players[G.dropResult?.attackerId]?.energy
    const resultDefenderEnergy = G.players[G.dropResult?.defenderId]?.energy
    const [rollSnapshot, setRollSnapshot] = useState(null)
    useEffect(() => {
        setRollSnapshot((previous) => {
            if (!hasDice) return null
            if (previous?.key === diceKey) return previous
            return { key: diceKey, attackerEnergy: resultAttackerEnergy, defenderEnergy: resultDefenderEnergy }
        })
    }, [hasDice, diceKey, resultAttackerEnergy, resultDefenderEnergy])
    const resultPlayers = G.dropResult && rollSnapshot?.key === diceKey ? {
        ...G.players,
        [G.dropResult.attackerId]: { energy: rollSnapshot.attackerEnergy },
        [G.dropResult.defenderId]: { energy: rollSnapshot.defenderEnergy },
    } : G.players
    const [swapReadyKey, setSwapReadyKey] = useState(null)
    useEffect(() => {
        if (!swapChoice || !showDice) return
        const timer = setTimeout(() => setSwapReadyKey(diceKey), 900)
        return () => clearTimeout(timer)
    }, [swapChoice, showDice, diceKey])
    const repeatTarget =
        G.dropResult &&
        Number(ctx.currentPlayer) === G.dropResult.attackerId &&
        !selection &&
        dropTargets.includes(G.dropResult.defenderId)
            ? G.dropResult.defenderId
            : null
    const [receivedCard, setReceivedCard] = useState(null)
    const previousHands = useRef(null)
    useEffect(() => {
        const hands = Object.fromEntries(
            Object.entries(G.players).map(([id, p]) => [id, p.cards.map((card) => card.id)])
        )
        const previous = previousHands.current
        const result = G.dropResult
        if (
            previous &&
            result?.id != null &&
            previous.rollId !== result.id &&
            Number(ctx.currentPlayer) === result.attackerId &&
            G.players[result.defenderId]?.energy === 0
        ) {
            const gained = hand.cards.find(
                (card) =>
                    previous.hands[result.defenderId]?.includes(card.id) &&
                    !previous.hands[result.attackerId]?.includes(card.id)
            )
            setReceivedCard(
                gained ? { id: gained.id, name: gained.Name, playerId: result.attackerId, rollId: result.id } : null
            )
        }
        previousHands.current = { hands, rollId: result?.id ?? null }
    }, [G.players, G.dropResult, ctx.currentPlayer, hand.cards])
    const receivedThisRoll =
        receivedCard &&
        receivedCard.playerId === Number(ctx.currentPlayer) &&
        receivedCard.rollId === G.dropResult?.id &&
        hand.cards.some((card) => card.id === receivedCard.id)
    const [handOverrideKey, setHandOverrideKey] = useState(null)
    const handSuppressed = (rollingDrop || showDice || !!swapChoice) && handOverrideKey !== diceKey
    // Target selection temporarily hides the hand without changing the user's manual preference.
    const targetedCardKey = selectedCard && targets.length > 0
        ? [ctx.currentPlayer, G.turn, G.currentMove, selectedCard.id].join(':')
        : null
    const [cardHandOverrideKey, setCardHandOverrideKey] = useState(null)
    const cardHandSuppressed = targetedCardKey !== null && cardHandOverrideKey !== targetedCardKey
    const handVisible = surfboard
        ? !humanActionsBlocked && !handHidden && (panel === 'cards' || cardSelectionPanel)
        : !handHidden && !handSuppressed && !cardHandSuppressed
    useEffect(() => {
        if (targetedCardKey === null) setCardHandOverrideKey(null)
    }, [targetedCardKey])
    const handRef = useRef(null)
    useEffect(() => {
        if (handVisible && handOverrideKey === diceKey) handRef.current?.scrollIntoView?.({ block: 'nearest' })
    }, [handVisible, handOverrideKey, diceKey])
    const [localDiscardOpen, setLocalDiscardOpen] = useState(false)
    const discardOpen = externalDiscardOpen ?? localDiscardOpen
    const setDiscardOpen = onDiscardOpenChange || setLocalDiscardOpen
    const [reshuffling, setReshuffling] = useState(false)
    const previousPiles = useRef({ deck: G.deck.length, discard: G.discardedCards.length })
    useEffect(() => {
        const previous = previousPiles.current
        previousPiles.current = { deck: G.deck.length, discard: G.discardedCards.length }
        if (previous.deck !== 0 || previous.discard === 0 || G.discardedCards.length !== 0) return
        setReshuffling(true)
    }, [G.deck.length, G.discardedCards.length])
    useEffect(() => {
        if (!reshuffling) return
        const timer = setTimeout(() => setReshuffling(false), 1100)
        return () => clearTimeout(timer)
    }, [reshuffling])
    const [inspection, setInspection] = useState(null)
    const inspected =
        handVisible && inspection?.playerId === ctx.currentPlayer && inspection?.turn === G.turn
            ? hand.cards.find((card) => card.id === inspection.cardId)
            : null
    const detailCard = surfboard && !['cards', 'selection'].includes(panel) ? null : inspected || selectedCard
    const detailIndex = detailCard ? hand.cards.indexOf(detailCard) : -1
    const feedback = getR1CardFeedback(G, ctx, detailIndex)
    const inspectingOther = !!selection && !!inspected && inspected.id !== selectedCard?.id
    const nextCardAction = inspectingOther
        ? 'Select this card to switch.'
        : !selectedCard
        ? 'Select this card to continue.'
        : feedback?.targets.length
        ? feedback.kind === 'attack'
            ? 'Choose a highlighted player.'
            : feedback.kind === 'jump'
            ? 'Choose a highlighted hex to use this card and end your turn.'
            : 'Choose a highlighted hex.'
        : 'Press Use card to confirm.'
    function inspectCard(cardId, pinned = false) {
        setInspection(cardId == null ? null : { cardId, pinned, playerId: ctx.currentPlayer, turn: G.turn })
        onPreviewCard(cardId)
    }
    const canConfirmCard = !!selectedCard && r1CardPlayable(G, ctx, selection.index) && targets.length === 0
    function playCard(index) {
        if (!r1CardPlayable(G, ctx, index)) {
            if (selection) setSelection(null)
            inspectCard(hand.cards[index].id, true)
            return
        }
        inspectCard(null)
        setCardHandOverrideKey(null)
        setSelection({ kind: 'card', index })
    }
    function confirmCard() {
        if (!canConfirmCard) return
        inspectCard(null)
        moves.useCard(selection.index)
        setSelection(null)
    }
    function resolveSwap(accept) {
        setDismissedDice(diceKey)
        inspectCard(null)
        setSelection(null)
        moves.resolveSwap(accept)
    }
    function backFromAttack() {
        if (selection.returnTo?.kind === 'hex') return onBackAttack(selection.returnTo)
        if (selection.returnTo?.kind === 'dice') {
            setDismissedDice(null)
            setSelection(null)
            return
        }
        if (selection.returnTo?.kind === 'board') {
            setSelection(null)
            return
        }
        setSelection({ kind: 'drop', diceCount: selection.diceCount })
    }
    const moveLabel =
        G.currentMove === 'use_card'
            ? 'Continue'
            : canPass
            ? 'End turn'
            : 'Choose a hex'
    const showFinishControl =
        !swapChoice &&
        (conquered ||
            (G.currentMove === 'maneuver' && !finishTargets.length) ||
            noMoveAvailable)
    const finishLabel = surfboard ? intl.get(moveLabel === 'End turn' ? 'ui.hud.endTurn' : 'ui.hud.continue').d(moveLabel) : moveLabel
    const finishButton = showFinishControl && (!surfboard || (canPass && (!selection || dropOverlay) && !rollingDrop)) && (
        <button type="button" className="r1-move-button" disabled={!canPass || !!selection}
            aria-label={finishLabel} title={finishLabel} onClick={() => { inspectCard(null); moves.pass() }}>
            <span className="r1-board-action-icon"><FeedbackIcon kind={surfboard && moveLabel === 'End turn' ? 'endTurn' : 'move'}/></span>
            {!surfboard && <span className="r1-move-label">{finishLabel}</span>}
        </button>
    )
    const movementLabel = intl.get('ui.hud.move').d('Move')
    const movementButton = surfboard && !rollingDrop && availableMovement.length > 0 && (
        <button type="button" className="r1-move-button r1-movement-shortcut"
            aria-label={movementLabel} title={movementLabel}
            aria-pressed={moveOverlay || requiredMovement} aria-disabled={requiredMovement || undefined}
            onClick={() => {
                if (requiredMovement) return
                setRevealedAttackReason(null)
                inspectCard(null)
                onClearHex()
                setHandHidden(true)
                closeViewerHand()
                setDismissedDice(diceKey)
                setSelection(moveOverlay ? null : { kind: 'move' })
            }}>
            <span className="r1-board-action-icon"><FeedbackIcon kind="move"/></span>
        </button>
    )
    const movementGuidance = surfboard && !humanActionsBlocked && !rollingDrop && (moveOverlay || requiredMovement) && (
        <span className="r1-select-hex" role="status" data-required={requiredMovement || undefined}>
            <FeedbackIcon kind="hex"/>
            {G.currentMove === 'current_first' ? intl.get('ui.hud.chooseFirstHex').d('Choose first hex · 1/2') :
                G.currentMove === 'current_second' ? intl.get('ui.hud.chooseFinalHex').d('Choose final hex · 2/2') :
                    intl.get('ui.hud.selectHex').d('Select a hex')}
        </span>
    )
    const handToggle = (
        <button
            type="button"
            className="r1-hand-toggle"
            disabled={surfboard && hand.cards.length === 0}
            data-card-state={cardRailState}
            onClick={() => {
                inspectCard(null)
                if (surfboard) {
                    if (rollingDrop || swapChoice) return
                    if (handVisible) {
                        if (cardSelectionPanel) setSelection(null)
                        setHandHidden(true)
                    } else {
                        if (selection) setSelection(null)
                        setDismissedDice(diceKey)
                        setHandHidden(false)
                    }
                    return
                }
                if (handSuppressed) {
                    setHandOverrideKey(diceKey)
                    setHandHidden(false)
                    if (targetedCardKey !== null) setCardHandOverrideKey(targetedCardKey)
                } else if (targetedCardKey !== null) {
                    setCardHandOverrideKey(handVisible ? null : targetedCardKey)
                    if (!handVisible) setHandHidden(false)
                } else setHandHidden((value) => !value)
            }}
            aria-expanded={handVisible}
            aria-label={handVisible ? 'Hide cards' : 'Show cards'}
            aria-describedby={`r1-hand-count-description-${dockDescriptionId}`}
            title={handVisible ? 'Hide cards' : 'Show cards'}
        >
            <HandInventoryIcon/>
            {!surfboard && <span className="r1-rail-copy">
                <strong>Cards</strong>
            </span>}
            <span className="r1-hand-count" aria-hidden="true">
                {hand.cards.length}{!surfboard && '/5'}
            </span>
            {cardRailState === 'used' && (
                <span className="r1-card-used-check" aria-hidden="true">
                    <FeedbackIcon kind="check" />
                </span>
            )}
            <span id={`r1-hand-count-description-${dockDescriptionId}`} className="r1-sr-only">
                {hand.cards.length} of 5 cards in hand
                {showTurnSteps || cardRailState === 'used' ? '; card ' + CARD_RAIL_LABELS[cardRailState].toLowerCase() : ''}
            </span>
            {!surfboard && <Chevron className="r1-hand-toggle-chevron" direction={handVisible ? 'down' : 'up'} />}
        </button>
    )
    const handCard = (
        <span
            className="r1-turn-card"
            data-available={cardAvailable}
            data-state={cardRailState}
            title={'Card ' + CARD_RAIL_LABELS[cardRailState].toLowerCase()}
        >
            {handToggle}
        </span>
    )

    const choosingDropTarget = selection?.kind === 'drop' && selection.targetPlayerId === undefined
    const targetButtons = targets.length > 0 && (
        <div
            className={choosingDropTarget ? 'r1-drop-target-list' : 'r1-targets'}
            aria-label={attacking ? 'Legal target players' : 'Legal target hexes'}
        >
            {attacking
                ? playerTargets.map((id) =>
                      choosingDropTarget ? (
                          <button
                              type="button"
                              key={id}
                              className="r1-drop-target-option"
                              aria-label={'Attack Player ' + (id + 1)}
                              aria-describedby={'r1-drop-target-' + dockDescriptionId + '-' + id}
                              onClick={() => onTarget(G.players[id].cellPosition, id)}
                          >
                              <PlayerIcon playerId={id} variant="r1-hex-player-avatar" />
                              <EnergyMeter energy={G.players[id].energy} cap={MAX_ENERGY} decorative
                                  className="r1-drop-target-energy"/>
                              <DropInAdvantage
                                  odds={getDropInAdvantage(player.energy, G.players[id].energy, maxAttackDice)}
                              />
                              <span id={'r1-drop-target-' + dockDescriptionId + '-' + id} className="r1-sr-only">
                                  Hex {hexNumber(G.players[id].cellPosition, G.activeCellIds)}; {G.players[id].energy} of {MAX_ENERGY} energy;{' '}
                                  {getDropInAdvantage(player.energy, G.players[id].energy, maxAttackDice)?.tone} with{' '}
                                  {maxAttackDice} {maxAttackDice === 1 ? 'die' : 'dice'}
                              </span>
                          </button>
                      ) : (
                          <button
                              type="button"
                              key={id}
                              aria-label={
                                  (selectedCard?.Name === 'Change' ? 'Swap with Player ' : 'Attack Player ') + (id + 1)
                              }
                              className="r1-target-player"
                              title={'Player ' + (id + 1)}
                              onClick={() => onTarget(G.players[id].cellPosition, id)}
                          >
                              <PlayerIcon playerId={id} variant="r1-target-player-avatar" />
                          </button>
                      )
                  )
                : targets.map((id) => (
                      <button
                          type="button"
                          key={id}
                          className="r1-target-hex"
                          aria-label={'Select hex ' + hexNumber(id, G.activeCellIds)}
                          onClick={() => onTarget(id)}
                      >
                          <HexBadge id={id} activeCellIds={G.activeCellIds} />
                      </button>
                  ))}
        </div>
    )

    function closeDiceResult() {
        if (swapChoice) setSwapReadyKey(diceKey)
        setDismissedDice(diceKey)
    }
    const diceResultLabel = surfboard ? intl.get('ui.hud.diceResult').d('Dice result') : 'Reopen dice result'
    const reopenDiceButton = reopenAvailable && (
        <button type="button" className="r1-reopen-dice" aria-label={diceResultLabel} title={diceResultLabel}
            aria-expanded={surfboard ? showDice : undefined}
            disabled={dropOverlay}
            onClick={() => {
                if (surfboard) {
                    setHandHidden(true)
                    closeViewerHand()
                    inspectCard(null)
                    if (moveOverlay) setSelection(null)
                    if (showDice) {
                        closeDiceResult()
                        return
                    }
                }
                setReopenedDice(diceKey)
                setDismissedDice(null)
            }}>
            {surfboard ? <SurfboardDiceIcon/> : <FeedbackIcon kind="dice" />}
        </button>
    )
    const compactSwap = !!swapChoice && !showDice
    const swapPanel = (
        <div className="r1-swap-choice" data-compact={compactSwap} role="group" aria-label="Position conquest">
            {compactSwap && (
                <div className="r1-compact-swap-header">
                    <strong className="r1-fell-indicator">
                        <PlayerIcon playerId={G.pendingSwap.targetPlayerId} /> Knockdown!
                    </strong>
                    {!surfboard && <div className="r1-compact-swap-tools">
                        {handToggle}
                        {reopenDiceButton}
                    </div>}
                </div>
            )}
            <span className="r1-sr-only">
                Player {(G.pendingSwap?.targetPlayerId ?? 0) + 1} fell. Swap to their hex and continue attacking without movement, or stay and continue.
            </span>
            <span>Swap uses all movement. You can still attack and conquer again.</span>
            <div className="r1-action-row">
                <button type="button" className="r1-move-button" onClick={() => resolveSwap(true)}>
                    Swap positions
                </button>
                <button type="button" onClick={() => resolveSwap(false)}>
                    Stay
                </button>
            </div>
        </div>
    )
    const dropPresentation = getDropResultPresentation(G.dropResult, resultPlayers)
    const conquestOutcome = !swapChoice && ['kept', 'swapped'].includes(G.dropResult?.conquestOutcome)
        ? G.dropResult.conquestOutcome : null
    const conquestLabel = conquestOutcome === 'kept' ? intl.get('ui.hud.positionKept').d('Position kept') :
        conquestOutcome === 'swapped' ? intl.get('ui.hud.positionsSwapped').d('Positions swapped') : null
    const repeatsConquestMessage = surfboard && showDice && conquestLabel &&
        /^(Kept your position\. Continue your turn\.|Swapped positions with Player \d+\.)$/.test(G.message || '')
    const showVictory = winner && !victoryPending
    const showMatchMessage = !rollingDrop && !winner && G.message &&
        G.message !== dismissedMessage &&
        !G.message.startsWith('Drop In:') &&
        !['Round 1: no attacks.', 'Choose a card, attack or move.'].includes(G.message) &&
        !/^Surf Current: choose your .*mandatory.*step\.$/i.test(G.message) &&
        /fell|lost|loses|recover|swap|redirect|jumped|surf current|kept/i.test(G.message)
    const resultPanel = !rollingDrop && (showVictory || showDice) && (
            <div
                className={'r1-match-event' + (showDice ? ' r1-dice-event' : '') + (showDice && !humanActionsBlocked ? '' : ' r1-glass')}
                data-outcome={showDice ? dropPresentation.tone : undefined}
                data-reopened={showDice && reopenedDice === diceKey}
                aria-live="polite"
            >
                {showVictory ? (
                    <>
                        <FeedbackIcon kind="flag" />
                        <strong>Player {winner.position + 1} wins!</strong>
                        <span>{G.winnerReason === 'dominion' ? 'Last surfer standing.' : 'First to the beach.'}</span>
                    </>
                ) : (
                    showMatchMessage && !repeatsConquestMessage && <span>{G.message}</span>
                )}
                {showDice && (
                    <PanelHeader
                        title={dropPresentation.title}
                        backLabel="Back from dice result"
                        closeLabel="Close dice result"
                        onBack={humanActionsBlocked || swapChoice ? undefined : () => {
                            setDismissedDice(diceKey)
                            if (lastDropOrigin?.kind === 'hex') onBackAttack(lastDropOrigin)
                            else if (lastDropOrigin?.kind !== 'board')
                                setSelection({ kind: 'drop', diceCount: maxAttackDice })
                        }}
                        onClose={closeDiceResult}
                    />
                )}
                {showDice && (
                    <DropResultDice
                        key={diceKey}
                        result={G.dropResult}
                        players={resultPlayers}
                        attackDice={G.atkDices}
                        defenseDice={G.defDices}
                        revealFall={botTurn || !swapChoice || swapReadyKey === diceKey}
                    />
                )}
                {surfboard && showDice && conquestLabel && (
                    <div className="r1-conquest-outcome" data-outcome={conquestOutcome}>
                        <FeedbackIcon kind={conquestOutcome === 'kept' ? 'check' : 'swap'}/>
                        <span>{conquestLabel}</span>
                    </div>
                )}
                {!humanActionsBlocked && showDice && receivedThisRoll && (!swapChoice || swapReadyKey === diceKey) && (
                    <div className="r1-received-card" aria-label={'Received card: ' + receivedCard.name}>
                        <R1Card name={receivedCard.name} variant="thumbnail" />
                        <span>
                            Received <strong>{receivedCard.name}</strong>
                        </span>
                    </div>
                )}
                {!humanActionsBlocked && showDice && swapChoice && swapReadyKey === diceKey && swapPanel}
                {!humanActionsBlocked && showDice && repeatTarget != null && (
                    <div className="r1-repeat-controls" aria-label="Repeat Drop In">
                        <div className="r1-repeat-dice" role="group" aria-label="Attack dice">
                            <DiceChoices
                                attackerEnergy={player.energy}
                                defenderEnergy={G.players[repeatTarget].energy}
                                maxDice={maxAttackDice}
                                selected={repeatCount}
                                onSelect={setRepeatDice}
                                scope="repeat"
                            />
                        </div>
                        <div className="r1-repeat-actions">
                            <button
                                type="button"
                                className="r1-repeat-action"
                                onClick={() => {
                                    setDismissedDice(diceKey)
                                    onRepeatDrop(G.players[repeatTarget].cellPosition, repeatCount, repeatTarget)
                                }}
                            >
                                Attack again
                            </button>
                            <button type="button" className="r1-repeat-stop" onClick={() => setDismissedDice(diceKey)}>
                                Stop
                            </button>
                        </div>
                    </div>
                )}
            </div>
        )

    // Recovery choices share a presentation, but only real hand cards consume inventory.
    const recoveryOptions = G.currentMove === 'recover' ? [
        {
            id: 'free', source: 'free', energy: 1, cardName: 'Recovery',
            className: 'r1-recover-button', labelKey: 'ui.hud.recoverFree',
            label: 'Recover free (1 energy)',
            execute: () => moves.recover(),
        },
        ...(recoveryCardIndex >= 0 ? [{
            id: 'lifeguard', source: 'card', energy: 3,
            cardName: hand.cards[recoveryCardIndex].Name,
            className: 'r1-lifeguard-button', labelKey: 'ui.hud.recoverLifeguard',
            label: 'Use Lifeguard float (3 energy)',
            canExecute: () => r1CardPlayable(G, ctx, recoveryCardIndex),
            execute: () => moves.useCard(recoveryCardIndex),
        }] : []),
    ] : []
    const recoveryActions = G.currentMove === 'recover' && (
        <div className="r1-turn-summary r1-recovery-actions" role="group" aria-label="Recovery options">
            {!surfboard && handToggle}
            {recoveryOptions.map(option => {
                const label = surfboard ? intl.get(option.labelKey).d(option.label) : option.label
                const execute = () => {
                    if (option.canExecute && !option.canExecute()) return
                    inspectCard(null)
                    setSelection(null)
                    option.execute()
                }
                return surfboard ? <R1Card key={option.id} name={option.cardName} variant="compact" interactive
                    className={option.className + ' sk-recovery-option'} data-recovery-source={option.source}
                    energy={option.energy} energyDisplay="bolts" aria-label={label} title={label} onClick={execute}/>
                    : <button key={option.id} type="button" className={option.className} onClick={execute}>{label}</button>
            })}
            {reopenDiceButton}
        </div>
    )
    const diceDetail = showDice && resultPanel && <div className="r1-dock-scroll sk-personal-dock-detail">{resultPanel}</div>
    const inventoryLocked = surfboard && (rollingDrop || !!swapChoice)
    const dockInventory = inventoryLocked && viewerHand.player?.cards.length ? null :
        viewerHand.readOnly ? <ViewerHandToggle hand={displayedViewerHand} cap={5} compact={surfboard}/> :
        !humanActionsBlocked ? (showTurnSteps ? handCard : handToggle) : null
    const attackExplanation = surfboard && !humanActionsBlocked && !rollingDrop && attackBelongsToPhase && attackBlocked && revealedAttackReason === attackReasonKey && (
        <span className="r1-drop-unavailable sk-attack-blocked-explanation" role="status">{attackReasonText}</span>
    )
    const dockDetails = <>{(surfboard ? viewerHand.id != null : !humanActionsBlocked) && diceDetail}{!humanActionsBlocked && compactSwap && swapPanel}{movementGuidance}{attackExplanation}</>


    return (
        <section className="r1-floating-hud" aria-label="R1 match controls">
            {showMatchChrome && <div
                className="r1-card-piles"
                aria-label="Card piles"
                data-reshuffling={reshuffling}
                data-world-piles={worldPiles}
            >
                <div className="r1-pile-item" aria-label={'Draw pile: ' + G.deck.length + ' cards'}>
                    <div
                        className="r1-pile-stack"
                        data-empty={G.deck.length === 0}
                        style={{ '--pile-depth': Math.min(14, Math.ceil(G.deck.length / 5)) + 'px' }}
                    >
                        {G.deck.length > 0 && <img className="r1-pile-top" src={cardBack} alt="" />}
                    </div>
                    <span className="r1-pile-label">
                        Deck <strong>{G.deck.length}</strong>
                    </span>
                </div>
                <button
                    type="button"
                    className="r1-pile-item r1-discard-button"
                    aria-label={'Discard ' + G.discardedCards.length}
                    aria-expanded={discardOpen}
                    onClick={() => setDiscardOpen((value) => !value)}
                >
                    <div
                        className="r1-pile-stack"
                        data-empty={G.discardedCards.length === 0}
                        style={{ '--pile-depth': Math.min(14, Math.ceil(G.discardedCards.length / 5)) + 'px' }}
                    >
                        {G.discardedCards.length > 0 && (
                            <R1Card className="r1-pile-face" name={G.discardedCards[G.discardedCards.length - 1].Name} />
                        )}
                    </div>
                    <span className="r1-pile-label">
                        Discard <strong>{G.discardedCards.length}</strong>
                    </span>
                </button>
                {reshuffling && <img className="r1-shuffle-card" src={cardBack} alt="" />}
                {discardOpen && <DiscardPanel G={surfboard ? G : undefined} cards={G.discardedCards} describe={name => describeCard(G, name)}
                    onClose={() => setDiscardOpen(false)}/>}
            </div>}
            {showMatchChrome && <MatchHud G={G} ctx={ctx} viewSettings={viewSettings} round={<RoundStatus G={G} ctx={ctx} />}
                players={<PlayerSidebar G={G} ctx={ctx} viewerPlayerId={surfboard ? viewerHand.id : undefined} controllers={controllers} targetPlayerIds={highlight.playerIds || []} onFocusPlayer={onFocusPlayer} />}
                feedback={<div className="r1-top-feedback" data-pinned={pinnedHex}>
                {terrainNotice && (
                    <div
                        className="r1-match-feedback r1-glass r1-terrain-loss"
                        data-gain={terrainNotice.direction === 'gain'}
                        role="status"
                        aria-label={terrainNotice.direction === 'gain' ? 'Terrain energy gain' : 'Terrain energy loss'}
                    >
                        Player {terrainNotice.playerId + 1} · {terrainNotice.source} ·{' '}
                        {terrainNotice.direction === 'gain'
                            ? terrainNotice.amount
                                ? '+' + terrainNotice.amount + ' energy'
                                : 'Energy full (5/5)'
                            : '−' + terrainNotice.amount + ' energy'}
                    </div>
                )}
                {hexFeedback && (
                    <div
                        className="r1-match-feedback r1-glass r1-hex-feedback r1-hex-information"
                        aria-label="Hex information"
                        data-status={hexFeedback.status}
                    >
                        <HexInspectionBody hexFeedback={hexFeedback} />
                        {pinnedHex && (
                            <CloseButton
                                className="r1-inspection-close"
                                label="Close hex information"
                                onClick={onClearHex}
                            />
                        )}
                    </div>
                )}
            </div>}
                event={mobileEventFeedback} />}
            {(!showDice || winner || viewerHand.id == null || (!surfboard && humanActionsBlocked)) && resultPanel}
            {rollingDrop && <div className="sk-dice-input-shield" data-bot-turn={botTurn} role="status" aria-live="polite" aria-label="Rolling dice"/>}
            {winner && diceTray && <div className="sk-table-dice-terminal">{diceTray}</div>}
            {!winner && <div className="r1-hud-dock">
                {diceTray}
                {displayedViewerHand.open && <div className="r1-dock-scroll"><ViewerHand G={surfboard ? G : undefined} hand={displayedViewerHand} initialInspectionIndex={initialInspectionIndex} newCards={newCards} describe={name => describeCard(G, name)}/></div>}
                {!humanActionsBlocked && (!surfboard || !rollingDrop) && <>
                    <div className="r1-dock-scroll">
                        {showMatchChrome && (keyboardMoves.length > 0 || (!selection && dropTargets.length > 0)) && (
                            <div className="r1-movement-access" aria-label="Keyboard board actions">
                                {keyboardMoves.map((id) => (
                                    <button
                                        type="button"
                                        key={id}
                                        aria-label={'Move to hex ' + hexNumber(id, G.activeCellIds)}
                                        onClick={() => moveOverlay ? onTarget(id) : moves.quickManeuver(id)}
                                    >
                                        <HexBadge id={id} activeCellIds={G.activeCellIds} />
                                    </button>
                                ))}
                                {!selection &&
                                    dropTargets.map((id) => (
                                        <button
                                            type="button"
                                            key={'attack-' + id}
                                            aria-label={'Attack Player ' + (id + 1)}
                                            onClick={() =>
                                                setSelection({
                                                    kind: 'drop',
                                                    diceCount: maxAttackDice,
                                                    targetCell: G.players[id].cellPosition,
                                                    targetPlayerId: id,
                                                    returnTo: { kind: 'board' },
                                                })
                                            }
                                        >
                                            <PlayerIcon playerId={id} />
                                        </button>
                                    ))}
                            </div>
                        )}
                        {detailCard && feedback && (
                            <CardContextPanel
                                G={G}
                                key={detailCard.id}
                                card={detailCard}
                                feedback={feedback}
                                selected={!!selectedCard && !inspectingOther}
                                closable={!!selectedCard || !!inspection?.pinned}
                                nextAction={nextCardAction}
                                canConfirm={canConfirmCard && !inspectingOther}
                                onConfirm={confirmCard}
                                targetButtons={selectedCard && !inspectingOther ? targetButtons : null}
                                playerTargets={attacking}
                                onClose={() => {
                                    inspectCard(null)
                                    if (selectedCard) setSelection(null)
                                }}
                            />
                        )}
                        {(!surfboard || (!rollingDrop && !showDice && !swapChoice && !moveOverlay && !requiredMovement && !detailCard && (!handVisible || !!selection))) && <div
                            className="r1-hud-context r1-glass"
                            data-attack-open={selection?.kind === 'drop' || undefined}
                            data-attack-selected={!!selectedDefender || undefined}
                        >
                            {selection?.kind === 'drop' && !selectedDefender && (
                                surfboard ? <PanelHeader title={intl.get('ui.hud.chooseOpponent').d('Choose an opponent')}
                                    closeLabel="Close attack selection" onClose={() => setSelection(null)}/> : <CloseButton
                                    className="r1-attack-close"
                                    label="Close attack selection"
                                    onClick={() => {
                                        inspectCard(null)
                                        setSelection(null)
                                    }}
                                />
                            )}

                            {selection?.kind === 'drop' && !dropReason && selectedDefender && (
                                <div className="r1-attack-dice" role="group" aria-label="Attack dice">
                                    <PanelHeader
                                        title="Choose dice"
                                        backLabel={
                                            selection.returnTo?.kind === 'hex'
                                                ? 'Back to hex'
                                                : selection.returnTo?.kind === 'dice'
                                                ? 'Back to dice result'
                                                : selection.returnTo?.kind === 'board'
                                                ? 'Back to board'
                                                : 'Choose opponent'
                                        }
                                        closeLabel="Close attack selection"
                                        onBack={backFromAttack}
                                        onClose={() => {
                                            if (!surfboard) inspectCard(null)
                                            setSelection(null)
                                        }}
                                    />
                                    <div className="r1-target-legend r1-dice-target">
                                        <PlayerIcon
                                            playerId={selection.targetPlayerId}
                                            variant="r1-legend-player-avatar"
                                        />
                                        <EnergyMeter energy={selectedDefender.energy} cap={MAX_ENERGY}
                                            label={'Player ' + (selection.targetPlayerId + 1)}
                                            className="r1-drop-target-energy"/>
                                    </div>
                                    <DiceChoices
                                        attackerEnergy={player.energy}
                                        defenderEnergy={selectedDefender.energy}
                                        maxDice={maxAttackDice}
                                        selected={selection.diceCount}
                                        onSelect={(count) => setSelection({ ...selection, diceCount: count })}
                                        scope="initial"
                                    />
                                    {selection.targetPlayerId !== undefined && (
                                        <button
                                            type="button"
                                            className="r1-drop-button r1-drop-confirm"
                                            aria-label={'Confirm Drop In · Player ' + (selection.targetPlayerId + 1)}
                                            onClick={() => onTarget(selection.targetCell, selection.targetPlayerId)}
                                        >
                                            Confirm Drop In
                                        </button>
                                    )}
                                    <span className="r1-sr-only">
                                        Compare highest dice first. Each lost pair costs 1 energy; ties favor the defender.
                                    </span>
                                </div>
                            )}
                            {!detailCard &&
                                !(selection?.kind === 'drop' && selectedDefender && !dropReason) &&
                                (selection || !['use_card', 'maneuver'].includes(G.currentMove)) &&
                                highlight.cellIds.length > 0 &&
                                highlightStyle && (
                                    <div className="r1-target-legend">
                                        {selection?.kind === 'drop' && selection.targetPlayerId !== undefined ? (
                                            <>
                                                <PlayerIcon
                                                    playerId={selection.targetPlayerId}
                                                    variant="r1-legend-player-avatar"
                                                />
                                                <span className="r1-sr-only">
                                                    Player {selection.targetPlayerId + 1}{' '}
                                                </span>
                                                selected · choose dice.
                                            </>
                                        ) : (
                                            <>
                                                <span
                                                    className="r1-target-swatch"
                                                    style={{ backgroundColor: highlightStyle.color }}
                                                    aria-hidden="true"
                                                />
                                                {choosingDropTarget
                                                    ? 'Repeated attacks · up to ' +
                                                      maxAttackDice +
                                                      (maxAttackDice === 1 ? ' die' : ' dice')
                                                    : highlight.preview
                                                    ? 'Choose a card, attack or move.'
                                                    : highlightStyle.label +
                                                      ' — select a highlighted ' +
                                                      (attacking ? 'opponent.' : 'hex.')}
                                            </>
                                        )}
                                    </div>
                                )}
                            {selection?.targetPlayerId === undefined &&
                                !selectedCard &&
                                (selection || !['use_card', 'maneuver'].includes(G.currentMove)) &&
                                targetButtons}
                        </div>}
                        {handVisible && (
                            <div
                                ref={handRef}
                                className="r1-hand"
                                aria-label={'Player ' + (hand.position + 1) + ' hand'}
                            >
                                {hand.cards.map((card, index) => {
                                    const { reason, playable } = getR1CardFeedback(G, ctx, index)
                                    return (
                                        <R1Card
                                            interactive
                                            name={card.Name}
                                            description={describeCard(G, card.Name) + (card.Name === 'Jumping' ? ' Playing this card ends your turn.' : '') + ' ' + (reason || '')}
                                            key={card.id}
                                            data-new-card={newCards.isNew(ctx.currentPlayer, hand.cards, index) || undefined}
                                            aria-disabled={!playable}
                                            aria-pressed={selection?.kind === 'card' && selection.index === index}
                                            style={{
                                                '--r1-fan-angle': (index - (hand.cards.length - 1) / 2) * 3 + 'deg',
                                            }}
                                            onMouseEnter={() => inspectCard(card.id)}
                                            onMouseLeave={() => {
                                                if (!inspection?.pinned) inspectCard(null)
                                            }}
                                            onFocus={() => inspectCard(card.id)}
                                            onBlur={() => {
                                                if (!inspection?.pinned) inspectCard(null)
                                            }}
                                            onClick={() => { newCards.acknowledge(ctx.currentPlayer, hand.cards, index); playCard(index) }}
                                        >
                                            <R1CardBadges isNew={newCards.isNew(ctx.currentPlayer, hand.cards, index)} blocked={!playable} />
                                        </R1Card>
                                    )
                                })}
                                {!hand.cards.length && <span className="r1-empty-hand r1-glass">No cards in hand</span>}
                            </div>
                        )}
                    </div>
                </>}
                {surfboard && panel === 'none' && showMatchMessage && <span className="sk-surfboard-message r1-glass" role="status">{G.message}</span>}
                <PlayerControlDock G={G} ctx={ctx} controllers={controllers} viewerPlayerId={viewerHand.id}
                    showCardCount={surfboard} compact={surfboard && humanActionsBlocked} inventory={surfboard ? dockInventory : null}
                    finish={surfboard && !humanActionsBlocked ? movementButton || (moveLabel === 'End turn' ? finishButton : null) : null}
                    details={surfboard ? dockDetails : null}>
                    {!surfboard && viewerHand.readOnly && <ViewerHandToggle hand={viewerHand} cap={5}/>}
                    {!surfboard && !showDice && showMatchMessage && <span className="sk-personal-dock-guidance" role="status">{G.message}</span>}

                    {!humanActionsBlocked && (!surfboard || !rollingDrop) && <>
                        {!surfboard && diceDetail}
                        {recoveryActions}
                        {!surfboard && conquered && !selection && (
                            <span className="sk-personal-dock-guidance">{surfboard ? intl.get('ui.hud.movementUsed').d('Movement used') : <>Movement used · {swapCard ? 'Attack, play a non-movement card or end turn.' : 'Attack or end turn.'}</>}</span>
                        )}
                        {!surfboard && compactSwap && swapPanel}
                        {(!compactSwap || surfboard) && !showTurnSteps && G.currentMove !== 'recover' && (!surfboard || reopenDiceButton) && (
                            <div className={surfboard && swapChoice ? 'r1-turn-summary' : 'r1-action-bar'}>
                                {!surfboard && handToggle}
                                {reopenDiceButton}
                            </div>
                        )}
                        {showTurnSteps && (
                            <div className="r1-turn-progress" aria-label="Turn progress">
                                <div className="r1-turn-summary">
                                    {!surfboard && handCard}
                                    {surfboard && reopenDiceButton}
                                    {(!surfboard || attackBelongsToPhase || dropOverlay) && <button
                                        type="button"
                                        className="r1-drop-shortcut"
                                        aria-label={surfboard ? intl.get('ui.hud.attacking').d('Drop In') : 'Drop In'}
                                        disabled={!surfboard && attackBlocked}
                                        aria-disabled={surfboard && attackBlocked ? true : undefined}
                                        aria-pressed={selection?.kind === 'drop'}
                                        aria-describedby={`r1-drop-status-${dockDescriptionId}`}
                                        title={surfboard && attackBlocked ? attackReasonText : (
                                            dropReason ||
                                            (selection && selection.kind !== 'drop' && !moveOverlay
                                                ? 'Close the selected card first.'
                                                : 'Choose a Drop In opponent. Conquest swaps use all movement but allow further attacks.')
                                        )}
                                        onClick={() => {
                                            if (attackBlocked) {
                                                if (surfboard) setRevealedAttackReason(key => key === attackReasonKey ? null : attackReasonKey)
                                                return
                                            }
                                            setRevealedAttackReason(null)
                                            inspectCard(null)
                                            if (surfboard && !dropOverlay) setDismissedDice(diceKey)
                                            setSelection(
                                                selection?.kind === 'drop'
                                                    ? null
                                                    : { kind: 'drop', diceCount: maxAttackDice }
                                            )
                                        }}
                                    >
                                        {surfboard ? <img className="sk-attack-command-art" src={attackCommandArt} alt="" draggable={false}/> : <FeedbackIcon kind="dropIn" />}
                                        {!surfboard && <span className="sk-compact-control-label">Drop In</span>}
                                    </button>}
                                    {!surfboard && reopenDiceButton}
                                    {(!surfboard || moveLabel !== 'End turn') && finishButton}
                                </div>
                                {!surfboard && <div className="r1-turn-guidance">
                                    {((!selection && !conquered) ||
                                        (selection?.kind === 'drop' && selection.targetPlayerId === undefined)) && (
                                        <span className="r1-select-hex">
                                            {selection?.kind === 'drop'
                                                ? 'Choose an opponent'
                                                : G.currentMove === 'current_second'
                                                ? 'Step 2/2 · Required'
                                                : G.currentMove === 'current_first'
                                                ? 'Step 1/2 · Select a hex (required)'
                                                : 'Select a hex'}{' '}
                                            <span aria-hidden="true">↗</span>
                                        </span>
                                    )}
                                    {dropReason && !selection && (
                                        <span className="r1-drop-unavailable">{dropReason}</span>
                                    )}
                                </div>}
                            </div>
                        )}
                        <span id={`r1-drop-status-${dockDescriptionId}`} role="status" className="r1-sr-only">
                            {(surfboard && attackBlocked ? attackReasonText : dropReason) ||
                                dropTargets.length +
                                    ' opponent(s) in range · Free attack, maximum energy loss ' +
                                    maxAttackDice +
                                    ' energy'}
                        </span>
                    </>}
                </PlayerControlDock>
            </div>}
        </section>
    )
}
