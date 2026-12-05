import React, { useContext, useEffect, useReducer, useRef, useState } from 'react'
import SessionBoard from './SessionBoard'
import OnlineMatchHistory from './OnlineMatchHistory'
import MatchVictory, { ResultReopen } from '../Board/MatchVictory'
import MatchUtilities, { MatchChromeContext } from '../Board/MatchUtilities'
import { useVictoryInspection } from '../Board/useVictoryInspection'
import { useTerrainPlayback } from '../../game/useTerrainPlayback'
import { editionWinner } from '../../game/editionPresentation'
import { localVictoryResult } from '../../game/victoryPresentation'

// For live sessions. Local history preview continues to use SessionBoard directly.
export default function SessionLiveBoard({ session, history, ...presentation }) {
    const chrome = useContext(MatchChromeContext)
    const [, refresh] = useReducer(value => value + 1, 0)
    useEffect(() => {
        const unsubscribe = session.subscribe(refresh)
        session.start()
        refresh()
        return () => { unsubscribe(); session.stop() }
    }, [session])
    const state = session.getPresentation()
    const view = session.getSnapshot()
    const ordered = Array.isArray(view?.visualFrames) ? { revision: view.revision, frames: view.visualFrames } : null
    const playback = useTerrainPlayback(state?.G, false, view?.id, ordered)
    // A visual board behind the authoritative revision is never actionable.
    // The server continues independently; the newest action keeps the usual local gating.
    const catchingUp = ordered && playback.queue.some(cue => cue.frameRevision !== view.revision)
    const inspection = useVictoryInspection()
    const [internalMode, setInternalMode] = useState('3d')
    const [historyOpen, setHistoryOpen] = useState(false)
    const [mapOpen, setMapOpen] = useState(false)
    const [mapHost, setMapHost] = useState(null)
    const rootRef = useRef(null)
    const changeHistoryOpen = value => { setHistoryOpen(value); if (value) setMapOpen(false) }
    const mapTools = history ? { host: mapHost, expanded: mapOpen, onExpandedChange: value => {
        setMapOpen(value)
        if (value) setHistoryOpen(false)
    }} : presentation.mapTools
    useEffect(() => {
        const root = rootRef.current
        if (!root || !history) return
        const dock = root.querySelector('.r1-hud-dock')
        const measure = () => {
            const height = dock ? Math.ceil(root.getBoundingClientRect().bottom - dock.getBoundingClientRect().top) + 6 : 12
            root.style.setProperty('--sk-utility-bottom', Math.max(12, height) + 'px')
        }
        measure()
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
        if (dock) observer?.observe(dock)
        observer?.observe(root)
        window.addEventListener('resize', measure)
        return () => { observer?.disconnect(); window.removeEventListener('resize', measure) }
    }, [history, mapHost, state?.G?.winner, internalMode])
    const viewMode = presentation.viewMode ?? internalMode
    const changeViewMode = presentation.onViewModeChange ?? setInternalMode
    if (!state) return null
    // Normal gameplay is enabled only with the versioned R1 scoped contract.
    if (!state.G?.draft && !(view?.stage === 'gameplay' && view.protocolVersion === 1 &&
        state.G?.ruleset === 'R1' && Array.isArray(view.legalIntents))) throw new Error('Online gameplay presentation requires authoritative legal queries')
    const victory = !state.G.draft && localVictoryResult(state.G, playback, editionWinner, presentation.preview)
    const resultKey = victory ? view.id + ':' + victory.cue.key : null
    if (victory && !inspection.isInspecting(resultKey)) return <main className="sk-match-result-screen">
        {chrome && <><div className="sk-online-result-utilities"><MatchUtilities G={state.G} settingsOnly/></div>
            <div className="sk-online-result-feedback">{chrome.feedback}</div></>}
        <MatchVictory key={resultKey} cue={victory.cue} startedAt={victory.startedAt} settled={victory.settled}
            reduced={playback.reducedMotion} viewMode={viewMode} onSkip={playback.skipVictory}
            onBackToBoard={() => { playback.skipVictory(); inspection.inspect(resultKey) }}
            claimFireworks={() => inspection.claimFireworks(resultKey)}
            onLeave={presentation.onLeave} leaveDisabled={presentation.locked} resultError={presentation.resultError}
            onPlayAgain={presentation.onPlayAgain} playAgainLabel={presentation.playAgainLabel} playAgainLabelKey={presentation.playAgainLabelKey} playAgainDisabled={presentation.locked}/>
    </main>
    const board = <>
        <SessionBoard {...presentation} session={session} state={state} terrainPlayback={playback}
            viewMode={viewMode} onViewModeChange={changeViewMode} mapTools={mapTools}
            locked={presentation.locked || Boolean(catchingUp) || (!state.G.draft && (editionWinner(state.G) != null || Boolean(state.ctx.gameover)))}
            expected={view} viewerState={state} />
        {victory && <ResultReopen onClick={inspection.reopen}/>}
    </>
    return history ? <div ref={rootRef} className="r1-local-history-game sk-online-history-board" data-edition="r1">
        {board}
        <OnlineMatchHistory matchId={view.id} revision={view.revision} connected={history.connected} loadPage={history.loadPage}
            activeCellIds={state.G.activeCellIds} open={historyOpen} onOpenChange={changeHistoryOpen} mapHostRef={setMapHost}/>
    </div> : board
}
