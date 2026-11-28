import { hexNumber } from '../../map/layout/hexNumber'
import React, { useEffect, useRef, useState } from 'react'
import './R1Hud.css'
import { botLabel, controllerFor, isBot } from '../../game/bots/controllers'
import PlayerIcon from './PlayerIcon'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import {
    r1PlayerCard,
    r1CardPlayable,
    r1DropPlayerTargets,
    r1MoveTargets,
    isBeach,
    HEX_CAPACITY,
    DROP_IN_RANGE,
    r1AttackUnavailableReason,
    r1MaxAttackDice,
} from '../../game/r1/SurfKingR1'
import { HexBadge, HexEffects, CardEffects, FeedbackIcon, terrainArt, compactHexAction } from './r1FeedbackVisuals'
import { getR1CardFeedback } from './r1CardFeedback'
import DropInAdvantage from './DropInAdvantage'
import PanelHeader from './PanelHeader'
import CloseButton from './CloseButton'
import { getDropInAdvantage } from './r1DropInOdds'
import { getR1RoundOrder } from './r1RoundOrder'
import { getCardRailState, getRoundHudProgress, getPlayerHudStatus, getTurnPositionLabel, TURN_STATUS_LABELS, CARD_RAIL_LABELS } from './r1HudState'
import { getR1TargetHighlight, r1SelectionTargets, r1SelectionPlayerTargets } from './r1TargetHighlight'
import { getTargetHighlightStyle } from '../../map/contract/targetHighlight'
import R1Card from './R1Card'
import cardBack from '../../assets/cards/r1/cardback.webp'

const descriptions = {
    'Energy x2': 'Gain 2 energy (max 5).',
    'Lifeguard float': 'Recover with 3 energy.',
    'Big wave': 'Opponent within 2 hexes loses up to 2 energy (minimum 1 remaining).',
    Sunburn: 'Opponent within 3 hexes loses 1 energy (minimum 1 remaining).',
    Stone: 'Place within 3 hexes; the surfer who first enters normally loses 1 energy and Stone is removed.',
    Tsunami: 'Adjacent opponent loses up to 3 energy (minimum 1 remaining).',
    Storm: 'Place within 2 hexes; entry costs 1 energy.',
    Cyclone: 'Place within 2 hexes; entry redirects to a random free neighboring hex.',
    Island: 'Place within 2 hexes; every ordinary entry restores 2 energy; Island stays in place.',
    Jumping: 'Land on an adjacent hazard, stay there and ignore its effect.',
    Amulet: 'Protect against opponent attacks and Change until your next turn.',
    Change: 'Swap positions with an unprotected standing opponent within 2 hexes instead of moving.',
    'Hang loose': 'Block Drop In until your next turn; attack cards and Change still apply.',
    'Surf Current': 'Move two legal steps. Stop early only on reaching the beach or falling; draw only once if upright.',
}

const adaptiveDescriptions = {
    'Big wave': 'Opponent within 3 hexes loses up to 2 energy (minimum 1 remaining).',
    Sunburn: 'Opponent within 4 hexes loses 1 energy (minimum 1 remaining).',
    Tsunami: 'Opponent within 2 hexes loses up to 3 energy (minimum 1 remaining).',
    Cyclone: 'Place within 3 hexes; entry redirects to a random free neighboring hex.',
    'Hang loose': 'Gain 1 energy (max 5) and block Drop In until your next turn; attack cards and Change still apply.',
}
const describeCard = (G, name) => (G?.boardSize && adaptiveDescriptions[name]) || descriptions[name]

export { r1SelectionTargets } from './r1TargetHighlight'

export { default as PlayerIcon } from './PlayerIcon'

const DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
}

function DiceFace({ value, lost }) {
    return (
        <span className="r1-die" data-lost={lost} data-empty={value == null} aria-hidden="true">
            {value == null
                ? '–'
                : Array.from({ length: 9 }, (_, index) => (
                      <i key={index} className="r1-die-pip" data-visible={DIE_PIPS[value]?.includes(index) || false} />
                  ))}
        </span>
    )
}

function EnergyMeter({ energy, lost = 0 }) {
    return (
        <div
            className="r1-energy-meter"
            role="meter"
            aria-label="Energy"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={energy}
        >
            {Array.from({ length: 5 }, (_, i) => (
                <span
                    key={i}
                    aria-hidden="true"
                    data-filled={i < energy}
                    data-lost={i >= energy && i < energy + lost}
                />
            ))}
            <span className="r1-sr-only">{energy}/5 energy</span>
        </div>
    )
}

function getDropResultPresentation(result, players, currentPlayer) {
    if (!result || !Number.isInteger(result.attackerLoss) || !Number.isInteger(result.defenderLoss))
        return { title: 'Roll result', tone: 'neutral' }
    const { attackerId, defenderId, attackerLoss, defenderLoss } = result
    const isAttacker = Number(currentPlayer) === attackerId
    if (defenderLoss > 0 && players[defenderId]?.energy === 0)
        return { title: 'Knockdown!', tone: 'win' }
    if (attackerLoss && defenderLoss) return { title: 'Trading blows!', tone: 'neutral' }
    if (attackerLoss) return { title: isAttacker ? 'You took a hit!' : 'Attacker hit!', tone: 'loss' }
    if (defenderLoss) return { title: isAttacker ? 'Opponent hit!' : 'Defender hit!', tone: 'win' }
    return { title: 'Stand-off!', tone: 'neutral' }
}

function getDicePairs(attackDice, defenseDice) {
    return Array.from({ length: Math.max(attackDice.length, defenseDice.length) }, (_, i) => {
        const attack = attackDice[i], defense = defenseDice[i]
        const result = attack == null || defense == null ? 'unpaired' : attack === defense ? 'tie' : attack > defense ? 'win' : 'loss'
        const label = { unpaired: 'Unpaired', tie: 'Tie', win: 'Defender −1', loss: 'Attacker −1' }[result]
        return {
            attack, defense, result,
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

function DropResultDice({ result, players, currentPlayer, attackDice, defenseDice, revealFall }) {
    const pairs = getDicePairs(attackDice, defenseDice)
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
                                        {Number(currentPlayer) === result.attackerId
                                            ? isAttack ? 'You' : 'Opponent'
                                            : role}
                                    </span>
                                    <EnergyMeter energy={energy} lost={loss} />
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
                                {pair.result === 'unpaired' ? '' : pair.result === 'tie' ? '=' : '·'}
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
    const compactPlacement = selected && feedback.kind === 'placement'
    const jumpEndsTurn = feedback.kind === 'jump'
    const placementNotes = {
        Stone: 'Normally damages on first entry, then disappears.',
        Storm: 'Damage on each ordinary entry.',
        Cyclone: 'Redirects on entry.',
        Island: 'Stays in place; restores energy on ordinary entry.',
    }
    return (
        <div className="r1-card-detail r1-glass" data-selected={selected} data-closable={closable} aria-label="Card information" aria-live="polite"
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
                        role="img" aria-label={feedback.playable ? 'Available' : 'Unavailable'}>
                        <FeedbackIcon kind={feedback.playable ? 'active' : 'lock'} />
                    </span>
                </div>
                {compactPlacement && <CardEffects name={card.Name} G={G} />}
                <p className="r1-card-description">
                    {compactPlacement ? placementNotes[card.Name] || describeCard(G, card.Name) : describeCard(G, card.Name)}
                </p>
                {jumpEndsTurn && (!selected || !feedback.playable) && (
                    <span className="r1-card-turn-ending">
                        <FeedbackIcon kind="clock" /> Playing this card ends your turn.
                    </span>
                )}
                {feedback.reason && (
                    <span className="r1-blocked-reason">
                        <FeedbackIcon kind="blocked" />
                        {feedback.reason}
                    </span>
                )}
                {feedback.playable && (
                    <div className="r1-card-guidance">
                        {['Energy x2', 'Lifeguard float'].includes(card.Name) && (
                            <span className="r1-card-target-count">Your energy: {feedback.action}</span>
                        )}
                        {canConfirm ? (
                            <button type="button" className="r1-confirm-card" onClick={onConfirm}>Use card</button>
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
                        <summary aria-label="Choose target hex by number">
                            <FeedbackIcon kind="range" />
                            <span>Hex list</span>
                            <span className="r1-card-hex-count">{feedback.targets.length}</span>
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

export function HexInspectionBody({ hexFeedback, expanded = false }) {
    const singleAmuletBlock =
        hexFeedback?.occupants?.length === 1 &&
        hexFeedback.occupants[0].blocked === 'Amulet' &&
        hexFeedback.action === 'This opponent is protected.'
    return (
        <div className="r1-inspection-body r1-hex-elements">
            <div className="r1-inspection-heading">
                <strong>Hex {hexFeedback.number ?? hexNumber(hexFeedback.id)}</strong>
                <span
                    className="r1-hex-number"
                    aria-label={(hexFeedback.occupants?.length || 0) + ' of ' + HEX_CAPACITY + ' spaces occupied'}
                >
                    <span className="r1-hex-capacity" aria-hidden="true">
                        {Array.from({ length: HEX_CAPACITY }, (_, i) => (
                            <i key={i} data-occupied={i < (hexFeedback.occupants?.length || 0)} />
                        ))}
                    </span>
                    {hexFeedback.full ? ' Full' : ''}
                </span>
            </div>
            <div className="r1-hex-terrain">
                {terrainArt[hexFeedback.title] ? (
                    <img className="r1-inspection-art" src={terrainArt[hexFeedback.title]} alt="" />
                ) : (
                    <span className="r1-inspection-symbol">
                        <FeedbackIcon kind={hexFeedback.title === 'Beach' ? 'flag' : 'wave'} />
                    </span>
                )}
                <div className="r1-hex-element-body">
                    <strong>{hexFeedback.title}</strong>
                    <HexEffects info={hexFeedback} />
                    {hexFeedback.entry && <span className="r1-hex-entry">{hexFeedback.entry}</span>}
                </div>
            </div>
            {hexFeedback.occupants?.map((p) => (
                <div
                    key={p.position}
                    className="r1-hex-occupant"
                    role="group"
                    aria-label={'Player ' + (p.position + 1) + ' details'}
                >
                    <PlayerIcon playerId={p.position} variant="r1-hex-player-avatar" />
                    <div className="r1-hex-element-body">
                        <div className="r1-hex-player-line">
                            <EnergyMeter energy={p.energy} />
                        </div>
                        {p.states
                            ?.filter((state) => !(singleAmuletBlock && state === 'Amulet · Protected'))
                            .map((state) => (
                                <span key={state} className="r1-hex-player-status">
                                    <FeedbackIcon
                                        kind={
                                            state.includes('Protected') || state.includes('shield')
                                                ? 'shield'
                                                : state === 'Winner' || state === 'Finished'
                                                ? 'flag'
                                                : 'wave'
                                        }
                                    />
                                    {state}
                                </span>
                            ))}
                        {p.eligible &&
                            !(
                                hexFeedback.occupants.length === 1 &&
                                ['Attack here', 'Drop In'].includes(compactHexAction(hexFeedback))
                            ) && (
                                <span className="r1-hex-player-status" data-eligible="true">
                                    <FeedbackIcon kind="target" />
                                    Eligible target
                                </span>
                            )}
                        {p.blocked &&
                            !singleAmuletBlock &&
                            !(
                                hexFeedback.occupants.length === 1 && p.blocked.includes(compactHexAction(hexFeedback))
                            ) && (
                                <span className="r1-hex-player-status" title={p.blocked}>
                                    <FeedbackIcon kind="blocked" />
                                    {p.blocked}
                                </span>
                            )}
                    </div>
                </div>
            ))}
            {!expanded && (
                <span className="r1-hex-action">
                    <FeedbackIcon
                        kind={
                            hexFeedback.status === 'ready'
                                ? 'active'
                                : hexFeedback.status === 'preview'
                                ? 'move'
                                : 'lock'
                        }
                    />
                    {singleAmuletBlock ? 'Amulet · Protected' : compactHexAction(hexFeedback)}
                </span>
            )}
            <span className="r1-sr-only">
                {hexFeedback.entry} {hexFeedback.occupantText} {hexFeedback.action} {hexFeedback.risk}
            </span>
        </div>
    )
}

export default function R1Controls({
    G,
    ctx,
    moves,
    selection,
    setSelection,
    onTarget,
    rollingDrop = false,
    lastDropOrigin = null,
    onRepeatDrop = () => {},
    onBackAttack = () => {},
    targetHighlight,
    onPreviewCard = () => {},
    hexFeedback = null,
    pinnedHex = false,
    onClearHex = () => {},
    worldPiles = false,
    discardOpen: externalDiscardOpen,
    onDiscardOpenChange,
    onFocusPlayer = () => {},
    botTurn = false,
    controllers,
}) {
    const player = G.players[ctx.currentPlayer]
    const roundOrder = getR1RoundOrder(G, ctx)
    const roundProgress = getRoundHudProgress(roundOrder)
    const hand = player
    const targets = r1SelectionTargets(G, ctx, selection)
    const highlight = targetHighlight || getR1TargetHighlight(G, ctx, selection)
    const highlightStyle = getTargetHighlightStyle(highlight.kind)
    const playerTargets = r1SelectionPlayerTargets(G, ctx, selection)
    const dropTargets = r1DropPlayerTargets(G, ctx)
    const dropReason = r1AttackUnavailableReason(G, ctx, DROP_IN_RANGE, dropTargets)
    const maxAttackDice = r1MaxAttackDice(player.energy)
    const selectedDefender =
        selection?.kind === 'drop' && selection.targetPlayerId !== undefined
            ? G.players[selection.targetPlayerId]
            : null
    const selectedCard = selection?.kind === 'card' ? hand.cards[selection.index] : null
    const attacking = selection?.kind === 'drop' || r1PlayerCard(selectedCard?.Name)
    const swapChoice = G.currentMove === 'swap_choice' && G.pendingSwap
    const swapCard = G.currentMove === 'swap_card'
    const showTurnSteps = ['use_card', 'maneuver', 'current_first', 'current_second'].includes(G.currentMove)
    const cardAvailable =
        ['use_card', 'swap_card', 'recover'].includes(G.currentMove) &&
        hand.cards.some((_, index) => r1CardPlayable(G, ctx, index))
    const recoveryCardIndex = G.currentMove === 'recover'
        ? selectedCard?.Name === 'Lifeguard float' && r1CardPlayable(G, ctx, selection.index)
            ? selection.index
            : hand.cards.findIndex((card, index) => card.Name === 'Lifeguard float' && r1CardPlayable(G, ctx, index))
        : -1
    const cardRailState = getCardRailState(G, ctx, cardAvailable)
    const noMoveAvailable =
        G.currentMove === 'use_card' && !r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx).length
    const keyboardMoves =
        !selection && ['use_card', 'maneuver', 'current_first', 'current_second'].includes(G.currentMove)
            ? r1MoveTargets(G.currentMove === 'use_card' ? { ...G, currentMove: 'maneuver' } : G, ctx)
            : []
    const canPass =
        swapCard ||
        G.currentMove === 'use_card' ||
        (G.currentMove === 'maneuver' && targets.length === 0)
    const winner = G.winner !== null ? G.players[G.winner] : null
    const [dismissedMessage, setDismissedMessage] = useState(null)
    useEffect(() => {
        if (!G.message) return
        setDismissedMessage(null)
        const timer = setTimeout(() => setDismissedMessage(G.message), 3500)
        return () => clearTimeout(timer)
    }, [G.message, G.turn])
    const [dismissedDice, setDismissedDice] = useState(null)
    const [repeatDice, setRepeatDice] = useState(null)
    const repeatCount = Math.min(repeatDice ?? maxAttackDice, maxAttackDice)
    const diceKey =
        G.dropResult?.id != null
            ? ['roll', G.turn, ctx.currentPlayer, G.dropResult.id, G.dropResult.attackerId, G.dropResult.defenderId,
                G.atkDices.join(','), G.defDices.join(','), G.dropResult.attackerLoss, G.dropResult.defenderLoss].join(':')
            : ['legacy', G.turn, ctx.currentPlayer, G.atkDices.join(','), G.defDices.join(',')].join(':')
    const hasDice = G.atkDices.length > 0
    const showDice = hasDice && dismissedDice !== diceKey
    const reopenAvailable = canReopenDice(
        hasDice && !!G.dropResult, showDice, rollingDrop, selection, G.dropResult?.attackerId, ctx.currentPlayer
    )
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
    const [handHidden, setHandHidden] = useState(false)
    const [handOverrideKey, setHandOverrideKey] = useState(null)
    const handSuppressed = (rollingDrop || showDice || !!swapChoice) && handOverrideKey !== diceKey
    // Target selection temporarily hides the hand without changing the user's manual preference.
    const targetedCardKey = selectedCard && targets.length > 0
        ? [ctx.currentPlayer, G.turn, G.currentMove, selectedCard.id].join(':')
        : null
    const [cardHandOverrideKey, setCardHandOverrideKey] = useState(null)
    const cardHandSuppressed = targetedCardKey !== null && cardHandOverrideKey !== targetedCardKey
    const handVisible = !handHidden && !handSuppressed && !cardHandSuppressed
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
    const [terrainNotice, setTerrainNotice] = useState(null)
    const {
        id: terrainEventId,
        playerId: terrainPlayer,
        amount: terrainAmount,
        source: terrainSource,
        direction: terrainDirection,
    } = G.terrainEnergyEvent || {}
    const seenTerrainEvent = useRef(terrainEventId ?? null)
    useEffect(() => {
        if (terrainEventId == null || terrainEventId === seenTerrainEvent.current) return
        seenTerrainEvent.current = terrainEventId
        setTerrainNotice({
            playerId: terrainPlayer,
            amount: terrainAmount,
            source: terrainSource,
            direction: terrainDirection,
        })
        const timer = setTimeout(() => setTerrainNotice(null), 2800)
        return () => clearTimeout(timer)
    }, [terrainEventId, terrainPlayer, terrainAmount, terrainSource, terrainDirection])
    const [inspection, setInspection] = useState(null)
    const inspected =
        handVisible && inspection?.playerId === ctx.currentPlayer && inspection?.turn === G.turn
            ? hand.cards.find((card) => card.id === inspection.cardId)
            : null
    const detailCard = inspected || selectedCard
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
        (swapCard ||
            (G.currentMove === 'maneuver' && !targets.length) ||
            noMoveAvailable)
    const handToggle = (
        <button
            type="button"
            className="r1-hand-toggle"
            data-card-state={cardRailState}
            onClick={() => {
                inspectCard(null)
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
            aria-describedby="r1-hand-count-description"
            title={handVisible ? 'Hide cards' : 'Show cards'}
        >
            <span className="r1-hand-toggle-icon" aria-hidden="true">
                <FeedbackIcon kind="cards" />
            </span>
            <span className="r1-rail-copy">
                <strong>Cards</strong>
            </span>
            <span className="r1-hand-count" aria-hidden="true">
                {hand.cards.length}/5
            </span>
            {cardRailState === 'used' && (
                <span className="r1-card-used-check" aria-hidden="true">
                    <FeedbackIcon kind="check" />
                </span>
            )}
            <span id="r1-hand-count-description" className="r1-sr-only">
                {hand.cards.length} of 5 cards in hand
                {showTurnSteps || cardRailState === 'used' ? '; card ' + CARD_RAIL_LABELS[cardRailState].toLowerCase() : ''}
            </span>
            <svg className="r1-hand-toggle-chevron" aria-hidden="true" viewBox="0 0 24 24">
                <path d={handVisible ? 'm6 9 6 6 6-6' : 'm6 15 6-6 6 6'} />
            </svg>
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
                              aria-describedby={'r1-drop-target-' + id}
                              onClick={() => onTarget(G.players[id].cellPosition, id)}
                          >
                              <PlayerIcon playerId={id} variant="r1-hex-player-avatar" />
                              <span className="r1-drop-target-energy" aria-hidden="true">
                                  {Array.from({ length: 5 }, (_, i) => (
                                      <span key={i} data-filled={i < G.players[id].energy}>
                                          <FeedbackIcon kind="energy" />
                                      </span>
                                  ))}
                              </span>
                              <DropInAdvantage
                                  odds={getDropInAdvantage(player.energy, G.players[id].energy, maxAttackDice)}
                              />
                              <span id={'r1-drop-target-' + id} className="r1-sr-only">
                                  Hex {hexNumber(G.players[id].cellPosition, G.activeCellIds)}; {G.players[id].energy} of 5 energy;{' '}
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

    const reopenDiceButton = reopenAvailable && (
        <button type="button" className="r1-reopen-dice" aria-label="Reopen dice result" title="Reopen dice result"
            onClick={() => {
                setReopenedDice(diceKey)
                setDismissedDice(null)
            }}>
            <FeedbackIcon kind="dice" />
        </button>
    )
    const compactSwap = !!swapChoice && !showDice
    const swapPanel = (
        <div className="r1-swap-choice r1-glass" data-compact={compactSwap} role="group" aria-label="Position conquest">
            {compactSwap && (
                <div className="r1-compact-swap-header">
                    <strong className="r1-fell-indicator">
                        <PlayerIcon playerId={G.pendingSwap.targetPlayerId} /> Knockdown!
                    </strong>
                    <div className="r1-compact-swap-tools">
                        {handToggle}
                        {reopenDiceButton}
                    </div>
                </div>
            )}
            <span className="r1-sr-only">
                Player {(G.pendingSwap?.targetPlayerId ?? 0) + 1} fell. Take their hex instead of moving, or stay and
                continue.
            </span>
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
    const dropPresentation = getDropResultPresentation(G.dropResult, resultPlayers, ctx.currentPlayer)
    const resultPanel = !rollingDrop &&
        (winner ||
            showDice ||
            (G.message &&
                G.message !== dismissedMessage &&
                !G.message.startsWith('Drop In:') &&
                !['Round 1: no attacks.', 'Choose a card, attack or move.'].includes(G.message) &&
                /fell|lost|loses|recover|swap|redirect|jumped|surf current|kept/i.test(G.message))) && (
            <div
                className={'r1-match-event r1-glass' + (showDice ? ' r1-dice-event' : '')}
                data-outcome={showDice ? dropPresentation.tone : undefined}
                data-reopened={showDice && reopenedDice === diceKey}
                aria-live="polite"
            >
                {winner ? (
                    <>
                        <FeedbackIcon kind="flag" />
                        <strong>Player {winner.position + 1} wins!</strong>
                        <span>{G.winnerReason === 'dominion' ? 'Last surfer standing.' : 'First to the beach.'}</span>
                    </>
                ) : (
                    G.message !== dismissedMessage &&
                    !(G.dropResult && G.message?.startsWith('Drop In:')) && <span>{G.message}</span>
                )}
                {showDice && (
                    <PanelHeader
                        title={dropPresentation.title}
                        backLabel="Back from dice result"
                        closeLabel="Close dice result"
                        onBack={botTurn || swapChoice ? undefined : () => {
                            setDismissedDice(diceKey)
                            if (lastDropOrigin?.kind === 'hex') onBackAttack(lastDropOrigin)
                            else if (lastDropOrigin?.kind !== 'board')
                                setSelection({ kind: 'drop', diceCount: maxAttackDice })
                        }}
                        onClose={() => {
                            if (swapChoice) setSwapReadyKey(diceKey)
                            setDismissedDice(diceKey)
                        }}
                    />
                )}
                {showDice && (
                    <DropResultDice
                        key={diceKey}
                        result={G.dropResult}
                        players={resultPlayers}
                        currentPlayer={ctx.currentPlayer}
                        attackDice={G.atkDices}
                        defenseDice={G.defDices}
                        revealFall={botTurn || !swapChoice || swapReadyKey === diceKey}
                    />
                )}
                {!botTurn && showDice && receivedThisRoll && (!swapChoice || swapReadyKey === diceKey) && (
                    <div className="r1-received-card" aria-label={'Received card: ' + receivedCard.name}>
                        <R1Card name={receivedCard.name} variant="thumbnail" />
                        <span>
                            Received <strong>{receivedCard.name}</strong>
                        </span>
                    </div>
                )}
                {!botTurn && showDice && swapChoice && swapReadyKey === diceKey && swapPanel}
                {!botTurn && showDice && repeatTarget != null && (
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

    return (
        <section className="r1-floating-hud" aria-label="R1 match controls">
            <header className="r1-hud-brand r1-glass" aria-label="Round status">
                <div className="r1-round-heading">
                    <span className="r1-brand-wave" aria-hidden="true">
                        <FeedbackIcon kind="wave" />
                    </span>
                    <span>{G.format ? G.format + ' · ROUND' : 'ROUND'}</span>
                    <strong>{String(G.turn).padStart(2, '0')}</strong>
                </div>
                <div className="r1-round-progress-label">
                    <span>Turn order</span>
                    <strong>
                        {roundProgress.current}/{roundProgress.total}
                    </strong>
                </div>
                <div
                    className="r1-round-segments"
                    role="progressbar"
                    aria-label="Completed turns this round"
                    aria-valuemin={0}
                    aria-valuemax={roundProgress.total}
                    aria-valuenow={roundProgress.completed}
                >
                    {roundOrder.map(({ id, status }) => (
                        <span key={id} data-status={status} aria-hidden="true" />
                    ))}
                </div>
            </header>
            <div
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
                {discardOpen && (
                    <div className="r1-discard-list r1-glass" aria-label="Discarded cards">
                        <div className="r1-discard-list-header">
                            <strong>Discarded cards</strong>
                            <CloseButton label="Close discarded cards" onClick={() => setDiscardOpen(false)} />
                        </div>
                        <div className="r1-discard-cards">
                            {G.discardedCards.length ? (
                                G.discardedCards
                                    .slice()
                                    .reverse()
                                    .map((card) => (
                                        <R1Card className="r1-discard-card" name={card.Name} key={card.id} />
                                    ))
                            ) : (
                                <span>No discarded cards</span>
                            )}
                        </div>
                        <small>When the deck is empty, the discard is shuffled on the next draw.</small>
                    </div>
                )}
            </div>
            <div className="r1-round-order" aria-label="Round play order">
                {roundOrder.map(({ id, status }, slot) => {
                    const p = G.players[id]
                    const turnStatus = getPlayerHudStatus(roundOrder, slot)
                    const turnPosition = getTurnPositionLabel(slot)
                    const state =
                        G.winner === p.position
                            ? 'Winner'
                            : isBeach(p.cellPosition)
                            ? 'Finished'
                            : p.energy === 0
                            ? 'Fallen'
                            : p.activeCard.some((c) => c.Name === 'Amulet')
                            ? 'Protected'
                            : p.activeCard.some((c) => c.Name === 'Hang loose')
                            ? 'Drop In shield'
                            : ''
                    return (
                        <button
                            type="button"
                            key={p.position}
                            className="surf-hand r1-player-badge r1-glass"
                            style={{
                                '--r1-player-color': PLAYER_BOARD_COLORS[p.position % PLAYER_BOARD_COLORS.length],
                            }}
                            data-current={status === 'now'}
                            data-order-status={status}
                            data-turn-status={turnStatus}
                            data-attack-target={highlight.playerIds?.includes(p.position) || false}
                            aria-current={status === 'now' ? 'step' : undefined}
                            aria-label={
                                'Focus camera on Player ' +
                                (p.position + 1) +
                                ', ' +
                                p.energy +
                                ' of 5 energy, ' +
                                p.cards.length +
                                ' cards, ' +
                                (status === 'now' ? 'current turn' : status === 'played' ? 'played' : TURN_STATUS_LABELS[turnStatus]) +
                                ', ' + turnPosition + ' in turn order' +
                                (state ? ', ' + state : '') +
                                (isBot(controllerFor(controllers, p.position)) ? ', ' + botLabel(controllerFor(controllers, p.position)) : '')
                            }
                            title={'Focus camera on Player ' + (p.position + 1)}
                            onClick={() => onFocusPlayer(p.position)}
                        >
                            <span className="r1-sidebar-player-heading">
                                <PlayerIcon playerId={p.position} />
                                <span className="r1-sidebar-player-copy">
                                    <strong>Player {p.position + 1}</strong>
                                    {isBot(controllerFor(controllers, p.position)) && <small className="r1-sidebar-turn-label">{botLabel(controllerFor(controllers, p.position))}</small>}
                                    <small className="r1-sidebar-turn-label">{TURN_STATUS_LABELS[turnStatus]}</small>
                                </span>
                                <span className="r1-sidebar-player-meta" aria-hidden="true">
                                    <span className="r1-sidebar-player-rank">
                                        <span className={status === 'played' ? 'r1-player-played' : 'r1-sidebar-status-icon'}>
                                            <FeedbackIcon kind={status === 'played' ? 'check' : status === 'now' ? 'active' : turnStatus === 'upNext' ? 'move' : 'clock'} />
                                        </span>
                                        <span className="r1-sidebar-turn-position">{turnPosition}</span>
                                    </span>
                                    <span className="r1-sidebar-hand-count" title={p.cards.length + ' cards in hand'}>
                                        <FeedbackIcon kind="cards" />
                                        {p.cards.length}
                                    </span>
                                </span>
                            </span>
                            <span className="r1-player-compact-energy" aria-hidden="true">
                                <FeedbackIcon kind="energy" />
                                <span className="r1-player-energy-segments">
                                    {Array.from({ length: 5 }, (_, i) => (
                                        <span key={i} data-filled={i < p.energy} />
                                    ))}
                                </span>
                                {p.energy}/5
                            </span>
                            {state && (
                                <span className="r1-player-compact-state" aria-hidden="true" title={state}>
                                    <FeedbackIcon
                                        kind={
                                            state === 'Protected' || state === 'Drop In shield'
                                                ? 'shield'
                                                : state === 'Winner' || state === 'Finished'
                                                ? 'flag'
                                                : 'warning'
                                        }
                                    />
                                    {state}
                                </span>
                            )}
                        </button>
                    )
                })}
            </div>
            <div className="r1-top-feedback" data-pinned={pinnedHex}>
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
            </div>
            {(!showDice || botTurn) && resultPanel}
            {rollingDrop && (
                <div className="r1-roll-overlay" role="status" aria-live="polite" aria-label="Rolling dice">
                    <div className="r1-roll-animation" aria-hidden="true">
                        <span />
                        <span />
                    </div>
                </div>
            )}
            {!winner && !botTurn && (
                <div className="r1-hud-dock">
                    <div className="r1-dock-scroll">
                        {showDice && resultPanel}
                        {(keyboardMoves.length > 0 || (!selection && dropTargets.length > 0)) && (
                            <div className="r1-movement-access" aria-label="Keyboard board actions">
                                {keyboardMoves.map((id) => (
                                    <button
                                        type="button"
                                        key={id}
                                        aria-label={'Move to hex ' + hexNumber(id, G.activeCellIds)}
                                        onClick={() => moves.quickManeuver(id)}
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
                        <div
                            className="r1-hud-context r1-glass"
                            data-attack-open={selection?.kind === 'drop' || undefined}
                            data-attack-selected={!!selectedDefender || undefined}
                        >
                            {selection?.kind === 'drop' && !selectedDefender && (
                                <CloseButton
                                    className="r1-attack-close"
                                    label="Close attack selection"
                                    onClick={() => {
                                        inspectCard(null)
                                        setSelection(null)
                                    }}
                                />
                            )}
                            {swapCard && (
                                <span>Position conquered. Use one remaining non-movement card or end turn.</span>
                            )}
                            {G.currentMove === 'recover' && (
                                <div className="r1-action-row r1-recovery-actions" role="group" aria-label="Recovery options">
                                    <button
                                        type="button"
                                        className="r1-recover-button"
                                        onClick={() => {
                                            inspectCard(null)
                                            setSelection(null)
                                            moves.recover()
                                        }}
                                    >
                                        Recover free (1 energy)
                                    </button>
                                    {recoveryCardIndex >= 0 && (
                                        <button
                                            type="button"
                                            className="r1-lifeguard-button"
                                            onClick={() => {
                                                if (!r1CardPlayable(G, ctx, recoveryCardIndex)) return
                                                inspectCard(null)
                                                setSelection(null)
                                                moves.useCard(recoveryCardIndex)
                                            }}
                                        >
                                            Use Lifeguard float (3 energy)
                                        </button>
                                    )}
                                </div>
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
                                            inspectCard(null)
                                            setSelection(null)
                                        }}
                                    />
                                    <div className="r1-target-legend r1-dice-target">
                                        <PlayerIcon
                                            playerId={selection.targetPlayerId}
                                            variant="r1-legend-player-avatar"
                                        />
                                        <span
                                            className="r1-drop-target-energy"
                                            role="img"
                                            aria-label={
                                                'Player ' +
                                                (selection.targetPlayerId + 1) +
                                                ', ' +
                                                selectedDefender.energy +
                                                ' of 5 energy'
                                            }
                                        >
                                            {Array.from({ length: 5 }, (_, i) => (
                                                <span
                                                    key={i}
                                                    data-filled={i < selectedDefender.energy}
                                                    aria-hidden="true"
                                                >
                                                    <FeedbackIcon kind="energy" />
                                                </span>
                                            ))}
                                        </span>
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
                                        Compare highest dice first. Each lost pair costs 1 energy; ties cost nothing.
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
                        </div>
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
                                            data-new-card={
                                                (!!receivedThisRoll && card.id === receivedCard.id) || undefined
                                            }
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
                                            onClick={() => playCard(index)}
                                        >
                                            {!!receivedThisRoll && card.id === receivedCard.id && (
                                                <span className="r1-new-card-badge">New</span>
                                            )}
                                            {!playable && (
                                                <span className="r1-card-unavailable-icon" aria-hidden="true">
                                                    <FeedbackIcon kind="blocked" />
                                                </span>
                                            )}
                                        </R1Card>
                                    )
                                })}
                                {!hand.cards.length && <span className="r1-empty-hand r1-glass">No cards in hand</span>}
                            </div>
                        )}
                    </div>
                    {compactSwap && swapPanel}
                    {!compactSwap && (!showTurnSteps || showFinishControl) && (
                        <div className="r1-action-bar r1-glass">
                            {!showTurnSteps && handToggle}
                            {!showTurnSteps && reopenDiceButton}
                            {showFinishControl && (
                                <button
                                    type="button"
                                    className="r1-move-button"
                                    disabled={!canPass || !!selection}
                                    aria-label={moveLabel}
                                    onClick={() => {
                                        inspectCard(null)
                                        moves.pass()
                                    }}
                                >
                                    <span className="r1-board-action-icon">
                                        <FeedbackIcon kind="move" />
                                    </span>
                                    <span className="r1-move-label">{moveLabel}</span>
                                </button>
                            )}
                        </div>
                    )}
                    {showTurnSteps && (
                        <div className="r1-turn-progress r1-glass">
                            <div className="r1-turn-summary" aria-label="Turn progress">
                                {handCard}
                                <button
                                    type="button"
                                    className="r1-drop-shortcut"
                                    disabled={!!dropReason || (!!selection && selection.kind !== 'drop')}
                                    aria-pressed={selection?.kind === 'drop'}
                                    aria-describedby="r1-drop-status"
                                    title={
                                        dropReason ||
                                        (selection && selection.kind !== 'drop'
                                            ? 'Close the selected card first.'
                                            : 'Choose a Drop In opponent')
                                    }
                                    onClick={() => {
                                        inspectCard(null)
                                        setSelection(
                                            selection?.kind === 'drop'
                                                ? null
                                                : { kind: 'drop', diceCount: maxAttackDice }
                                        )
                                    }}
                                >
                                    <FeedbackIcon kind="dropIn" />
                                    Drop In
                                </button>
                                {reopenDiceButton}
                                <div className="r1-turn-guidance">
                                    {(!selection ||
                                        (selection.kind === 'drop' && selection.targetPlayerId === undefined)) && (
                                        <span className="r1-select-hex">
                                            {selection?.kind === 'drop'
                                                ? 'Choose an opponent'
                                                : G.currentMove === 'current_second'
                                                ? 'Step 2/2 · Required'
                                                : G.currentMove === 'current_first'
                                                ? 'Step 1/2 · Select a hex'
                                                : 'Select a hex'}{' '}
                                            <span aria-hidden="true">↗</span>
                                        </span>
                                    )}
                                    {dropReason && !selection && (
                                        <span className="r1-drop-unavailable">{dropReason}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    <span id="r1-drop-status" role="status" className="r1-sr-only">
                        {dropReason ||
                            dropTargets.length +
                                ' opponent(s) in range · Free attack, maximum energy loss ' +
                                maxAttackDice +
                                ' energy'}
                    </span>
                </div>
            )}
        </section>
    )
}
