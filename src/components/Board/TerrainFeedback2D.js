import React from 'react'
import { HexBadge, FeedbackIcon } from './r1FeedbackVisuals'
import PlayerIcon from './PlayerIcon'
import R1Card from './R1Card'

// A presentation-only view of the session's current terrain cue. No local
// timer or event detection; switching the board view does not restart playback.
export default function TerrainFeedback2D({ cue, activeCellIds, viewMode = '2d' }) {
    if (!cue || !['route', 'energy', 'card', 'combat', 'fall', 'recover', 'victory'].includes(cue.kind)) return null
    return <div className="sk-terrain-feedback-2d" data-view={viewMode} key={cue.key} role="status">
        {cue.kind === 'victory' && <div className="sk-victory-event">
            <FeedbackIcon kind="flag"/><PlayerIcon playerId={cue.playerId}/>
            <strong>Player {cue.playerId + 1} wins!</strong>
            <span>{cue.reason === 'dominion' ? 'Last surfer standing.' : 'Reached the beach.'}</span>
        </div>}
        {cue.kind === 'combat' && <>
            <div><FeedbackIcon kind="dropIn"/><strong>Drop In</strong>
                {cue.attackerLoss === 0 && cue.defenderLoss === 0 && <span>Tie</span>}</div>
            <div><PlayerIcon playerId={cue.attackerId}/><span>{cue.attackerLoss ? '−' + cue.attackerLoss + ' energy' : 'No loss'}</span>
                <FeedbackIcon kind="dice"/><PlayerIcon playerId={cue.defenderId}/><span>{cue.defenderLoss ? '−' + cue.defenderLoss + ' energy' : 'No loss'}</span></div>
            {!!cue.attackerDice?.length && !!cue.defenderDice?.length && <div className="sk-combat-dice">
                <span aria-label="Attack dice">{cue.attackerDice.join(' · ')}</span><span>vs</span>
                <span aria-label="Defense dice">{cue.defenderDice.join(' · ')}</span>
            </div>}
        </>}
        {['fall', 'recover'].includes(cue.kind) && cue.riders.map(rider => <div key={rider.playerId}>
            <PlayerIcon playerId={rider.playerId}/><FeedbackIcon kind={cue.kind === 'fall' ? 'wave' : 'energy'}/>
            <strong>{cue.kind === 'fall' ? 'Fell off the board' : 'Recovered'}</strong>
            {cue.kind === 'recover' && rider.amount > 0 && <span>{'+' + rider.amount + ' energy'}</span>}
        </div>)}
        {cue.kind === 'card' && <div className="sk-card-event">
            <PlayerIcon playerId={cue.playerId}/><R1Card name={cue.name} variant="thumbnail"/>
            <strong>{cue.name}</strong>
            {cue.targetId != null && <><FeedbackIcon kind="move"/><PlayerIcon playerId={cue.targetId}/></>}
            {cue.targetId == null && cue.to != null && <HexBadge id={cue.to} activeCellIds={activeCellIds}/>}
            {cue.direction && cue.amount > 0 && <span>{(cue.direction === 'gain' ? '+' : '−') + cue.amount + ' energy'}</span>}
            {!!cue.affected?.length && <span>{cue.affected.length} affected · {cue.affected.map(id => 'P' + (id + 1)).join(', ')}</span>}
        </div>}
        {cue.kind === 'route' && <div><PlayerIcon playerId={Number(cue.playerId)}/><FeedbackIcon kind="swirl"/>
            <strong>Cyclone · Redirected</strong><HexBadge id={cue.via} activeCellIds={activeCellIds}/><FeedbackIcon kind="move"/>
            <HexBadge id={cue.to} activeCellIds={activeCellIds}/></div>}
        {cue.kind === 'energy' && <div><PlayerIcon playerId={Number(cue.playerId)}/><FeedbackIcon kind="energy"/>
            <strong>{cue.source}</strong><span>{cue.amount ? (cue.direction === 'gain' ? '+' : '−') + cue.amount + ' energy' :
                cue.direction === 'gain' ? 'Energy full' : 'No additional energy loss'}</span></div>}
    </div>
}
