import React from 'react'
import { HexBadge, FeedbackIcon } from './r1FeedbackVisuals'
import PlayerIcon from './PlayerIcon'
import R1Card from './R1Card'

// A presentation-only view of the session's current terrain cue. No local
// timer or event detection; switching the board view does not restart playback.
export default function TerrainFeedback2D({ cue, activeCellIds, viewMode = '2d' }) {
    if (!cue || !['route', 'energy', 'card'].includes(cue.kind)) return null
    return <div className="sk-terrain-feedback-2d" data-view={viewMode} key={cue.key} role="status">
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
