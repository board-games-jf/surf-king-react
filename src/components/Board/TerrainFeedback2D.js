import React from 'react'
import { HexBadge, FeedbackIcon } from './r1FeedbackVisuals'
import PlayerIcon from './PlayerIcon'

// A presentation-only view of the session's current terrain cue. No local
// timer or event detection; switching the board view does not restart playback.
export default function TerrainFeedback2D({ cue, activeCellIds, viewMode = '2d' }) {
    if (!cue || !['route', 'energy'].includes(cue.kind)) return null
    return <div className="sk-terrain-feedback-2d" data-view={viewMode} key={cue.key} role="status">
        {cue.kind === 'route' && <div><PlayerIcon playerId={Number(cue.playerId)}/><FeedbackIcon kind="swirl"/>
            <strong>Cyclone · Redirected</strong><HexBadge id={cue.via} activeCellIds={activeCellIds}/><FeedbackIcon kind="move"/>
            <HexBadge id={cue.to} activeCellIds={activeCellIds}/></div>}
        {cue.kind === 'energy' && <div><PlayerIcon playerId={Number(cue.playerId)}/><FeedbackIcon kind="energy"/>
            <strong>{cue.source}</strong><span>{cue.amount ? (cue.direction === 'gain' ? '+' : '−') + cue.amount + ' energy' :
                cue.direction === 'gain' ? 'Energy full' : 'No additional energy loss'}</span></div>}
    </div>
}
