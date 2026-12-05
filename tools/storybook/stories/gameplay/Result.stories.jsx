import React from 'react'
import MatchVictory from '../../../../src/components/Board/MatchVictory'
import CoastalGameSurface from '../../preview/CoastalGameSurface'
import { useReviewMode } from '../../preview/ReviewTheme'

function ResultReview({ reason = 'beach', disabled = false, member = false, inspectionOnly = false, reduced = false, onPlayAgain, onLeave, onBackToBoard }) {
    const { view } = useReviewMode()
    return <CoastalGameSurface><main className="sk-match-result-screen">
        <MatchVictory cue={{ playerId: 2, reason }} settled forceStatic={view === '2d' || reason === 'dominion'}
            reduced={reduced} viewMode={view} onBackToBoard={onBackToBoard}
            onPlayAgain={inspectionOnly ? undefined : onPlayAgain}
            playAgainLabelKey={member ? 'joinRematch' : 'playAgain'}
            playAgainDisabled={disabled} onLeave={inspectionOnly ? undefined : onLeave} leaveDisabled={disabled}/>
    </main></CoastalGameSurface>
}

export default {
    title: 'Gameplay/Result', id: 'current-gameplay-result', component: ResultReview,
    args: { onBackToBoard: () => {}, onPlayAgain: () => {}, onLeave: () => {} },
    parameters: { docs: { description: { component: 'The existing persistent match result with shared coastal controls; no replacement celebration or real rematch. Global theme/view select presentation only. Visual review pending.' } } },
}
export const BeachResult = { name: 'Beach result', args: { reason: 'beach' } }
export const DominionResult = { name: 'Dominion result', args: { reason: 'dominion' } }
export const OnlineMember = { name: 'Online member', args: { member: true } }
export const Reconnecting = { name: 'Reconnecting', args: { disabled: true } }
export const InspectionOnly = { name: 'Inspection only', args: { inspectionOnly: true } }

export const ReducedMotion = { name: 'Reduced motion', args: { reduced: true } }
