import React from 'react'
import PlayerIcon from '../Board/PlayerIcon'
import R1Card from '../Board/R1Card'
import DiceComparison from '../Board/DiceComparison'
import { useSurfboardHud } from '../Board/PlayerControlDock'
import { FeedbackIcon, HexBadge, EffectChip, VisualFact, visualText } from '../Board/r1FeedbackVisuals'
import { resolveCardArt, cardTone, terrainArt } from '../Board/r1CardArt'
import '../../pages/LocalPage/LocalHistoryGame.css'

const moveVisual = {
    chooseStart: { icon: 'target', tone: 'move' },
    quickManeuver: { icon: 'move', tone: 'move' },
    maneuver: { icon: 'move', tone: 'move' },
    dropIn: { icon: 'dice', tone: 'attack' },
    useCard: { icon: 'cards', tone: 'card' },
    recover: { icon: 'energy', tone: 'recovery' },
    resolveSwap: { icon: 'move', tone: 'jump' },
    pass: { icon: 'clock', tone: 'neutral' },
}

function HistoryDetail({ detail, activeCellIds, visual, attackerId, defenderId }) {
    if (detail.kind === 'player') return (
        <span className="r1-history-detail"><FeedbackIcon kind="target" />
            <PlayerIcon playerId={detail.playerId} variant="r1-history-target" />
        </span>
    )
    if (detail.kind === 'hex') return (
        <span className="r1-history-detail">
            {detail.landed && <FeedbackIcon kind="move" />}
            <HexBadge id={detail.id} activeCellIds={activeCellIds} />
            {detail.origin && <FeedbackIcon kind="move" />}
        </span>
    )
    if (visual && detail.kind === 'energy') return (
        <VisualFact kind="energy" tone={detail.delta < 0 ? 'bad' : 'good'}>
            {(detail.delta < 0 ? '−' : detail.delta > 0 ? '+' : '') + Math.abs(detail.delta)}
            {['own','target'].includes(detail.subject) ? ' · ' + visualText(detail.subject) : detail.subject ? ' · ' + detail.subject : ''}
        </VisualFact>
    )
    if (visual && detail.kind === 'dice') return <DiceComparison attackDice={detail.attack} defenseDice={detail.defense}
        result={detail} attackerId={attackerId} defenderId={defenderId}/>
    if (detail.kind === 'energy') return (
        <EffectChip kind="energy" tone={detail.delta < 0 ? 'bad' : 'good'}>
            {(detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta)}{detail.subject ? ' ' + detail.subject : ''}
        </EffectChip>
    )
    if (detail.kind === 'dice') return <EffectChip kind="balanced">Attack {detail.attack.join(' · ')} / Defense {detail.defense.join(' · ')}</EffectChip>
    if (detail.kind === 'fall') return <span className="r1-history-fall"><FeedbackIcon kind="wave" />{detail.playerId != null && <PlayerIcon playerId={detail.playerId}/>} {detail.text}</span>
    if (detail.kind === 'terrain') return (
        <span className="r1-history-terrain" data-terrain={detail.name}>
            <img src={terrainArt[detail.name]} alt="" draggable={false} />
            <span className="r1-history-terrain-copy">
                <strong>{detail.playerId != null && <PlayerIcon playerId={detail.playerId}/>} {detail.name}{detail.name === 'Cyclone' ? ' · Redirected' : ''}</strong>
                <span className="r1-history-terrain-route">
                    {detail.name === 'Cyclone' ? <><HexBadge id={detail.from} activeCellIds={activeCellIds}/><FeedbackIcon kind="swirl"/><FeedbackIcon kind="move"/><HexBadge id={detail.to} activeCellIds={activeCellIds}/></> :
                        <><HexBadge id={detail.id} activeCellIds={activeCellIds}/><EffectChip kind="energy" tone={detail.delta < 0 || detail.zeroLoss ? 'bad' : 'good'}>{detail.zeroLoss ? (visual ? visualText('noLoss') : 'No extra loss') : detail.delta === 0 ? (visual ? visualText('full') : 'Energy full') : (detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta)}</EffectChip></>}
                </span>
            </span>
        </span>
    )
    return <EffectChip kind="balanced">{detail.text}</EffectChip>
}

// The shared visual primitives keep history consistent with the game HUD.
export function HistoryAction({ action, round, revision, activeCellIds }) {
    const visualFirst = useSurfboardHud()
    const visual = moveVisual[action.move] || { icon: 'flag', tone: 'neutral' }
    const tone = cardTone[action.cardName] || visual.tone
    const hasArtwork = Boolean(resolveCardArt(action.cardName))
    const effects = action.details.filter(detail => ['terrain', 'fall'].includes(detail.kind))
    const details = action.details.filter(detail => !['terrain', 'fall'].includes(detail.kind))
    const defenderId = details.find(detail => detail.kind === 'player')?.playerId
    return (
        <span className="r1-history-entry" data-tone={tone} aria-hidden="true">
            <span className="r1-history-identity">
                {action.playerId != null
                    ? <PlayerIcon playerId={action.playerId} variant="r1-history-actor" />
                    : <span className="r1-history-system-icon"><FeedbackIcon kind="flag" /></span>}
            </span>
            <span className="r1-history-entry-copy">
                <span className="r1-history-round">{round == null ? 'Action ' + revision : round === 0 ? 'Setup' : 'Round ' + round}</span>
                <strong className="r1-history-action-text">
                    <FeedbackIcon kind={visual.icon} />
                    {action.cardName || action.label}
                </strong>
                {details.length > 0 && <span className="r1-history-details">
                    {details.map((detail, i) => <HistoryDetail key={i} detail={detail} activeCellIds={activeCellIds} visual={visualFirst} attackerId={action.playerId} defenderId={defenderId} />)}
                </span>}
            </span>
            {hasArtwork && <R1Card name={action.cardName} variant="thumbnail" className="r1-history-card-art" />}
            {effects.length > 0 && <span className="r1-history-terrain-list">
                {effects.map((detail, i) => <HistoryDetail key={i} detail={detail} activeCellIds={activeCellIds} visual={visualFirst} attackerId={action.playerId} defenderId={defenderId} />)}
            </span>}
        </span>
    )
}

