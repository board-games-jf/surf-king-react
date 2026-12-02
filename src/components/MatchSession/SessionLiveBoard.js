import React, { useEffect, useReducer, useState } from 'react'
import SessionBoard from './SessionBoard'
import MatchVictory from '../Board/MatchVictory'
import { useVictoryInspection } from '../Board/useVictoryInspection'
import { useTerrainPlayback } from '../../game/useTerrainPlayback'
import { editionWinner } from '../../game/editionPresentation'
import { localVictoryResult } from '../../game/victoryPresentation'

// For live sessions. Local history preview continues to use SessionBoard directly.
export default function SessionLiveBoard({ session, ...presentation }) {
    const [, refresh] = useReducer(value => value + 1, 0)
    useEffect(() => {
        const unsubscribe = session.subscribe(refresh)
        session.start()
        refresh()
        return () => { unsubscribe(); session.stop() }
    }, [session])
    const state = session.getPresentation()
    const view = session.getSnapshot()
    const playback = useTerrainPlayback(state?.G, false, view?.id)
    const inspection = useVictoryInspection()
    const [internalMode, setInternalMode] = useState('3d')
    const viewMode = presentation.viewMode ?? internalMode
    const changeViewMode = presentation.onViewModeChange ?? setInternalMode
    if (!state) return null
    // Normal gameplay is enabled only with the versioned R1 scoped contract.
    if (!state.G?.draft && !(view?.stage === 'gameplay' && view.protocolVersion === 1 &&
        state.G?.ruleset === 'R1' && Array.isArray(view.legalIntents))) throw new Error('Online gameplay presentation requires authoritative legal queries')
    const victory = !state.G.draft && localVictoryResult(state.G, playback, editionWinner, presentation.preview)
    const resultKey = victory ? view.id + ':' + victory.cue.key : null
    if (victory && !inspection.isInspecting(resultKey)) return <main className="sk-match-result-screen">
        <MatchVictory key={resultKey} cue={victory.cue} startedAt={victory.startedAt} settled={victory.settled}
            reduced={playback.reducedMotion} viewMode={viewMode} onSkip={playback.skipVictory}
            onBackToBoard={() => { playback.skipVictory(); inspection.inspect(resultKey) }}
            claimFireworks={() => inspection.claimFireworks(resultKey)}
            onLeave={presentation.onLeave} leaveDisabled={presentation.locked} resultError={presentation.resultError}/>
    </main>
    return <>
        <SessionBoard {...presentation} session={session} state={state} terrainPlayback={playback}
            viewMode={viewMode} onViewModeChange={changeViewMode}
            locked={presentation.locked || (!state.G.draft && (editionWinner(state.G) != null || Boolean(state.ctx.gameover)))}
            expected={view} viewerState={state} />
        {victory && <button type="button" className="sk-reopen-victory" onClick={inspection.reopen}>View result</button>}
    </>
}
