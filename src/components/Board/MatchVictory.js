import React, { useEffect, useMemo, useState } from 'react'
import VictoryFireworks from './VictoryFireworks'
import VictoryScene from '../../map/views/Board3D/VictoryScene'
import { resolveBoardSurferStyle } from '../../map/views/Board3D/surferStyle'
import { readLocalSurferProfiles } from '../../map/views/Board3D/localSurferProfiles'
import { VICTORY_DURATION } from '../../map/views/Board3D/victoryMotion'
import { victoryCueTime } from '../../game/victoryPresentation'

// Presentation only. The match is already finished; the queue owns completion.
export default function MatchVictory({ cue, startedAt, reduced, viewMode, onViewModeChange, onSkip, settled = false, forceStatic = false, onPlayAgain, playAgainLabel = 'Play again', playAgainDisabled = false, onLeave, onBackToBoard, claimFireworks, leaveDisabled = false, resultError }) {
    const [ready, setReady] = useState(null)
    const [error, setError] = useState(null)
    const playerId = String(cue.playerId)
    const profile = useMemo(() => {
        const style = resolveBoardSurferStyle(playerId, readLocalSurferProfiles()[playerId])
        return { playerId, character: style.character, boardType: style.boardType }
    }, [playerId])
    const persistentResult = !!onBackToBoard || (!!onPlayAgain && !!onLeave)
    const staticResult = forceStatic || reduced || viewMode !== '3d' || cue.reason !== 'beach' || !!error || ready === false
    const [, setSample] = useState(0)
    useEffect(() => {
        if (staticResult || settled || startedAt == null) return
        let frame
        const tick = () => {
            const elapsed = victoryCueTime(startedAt, Date.now())
            setSample(elapsed)
            if (elapsed < VICTORY_DURATION) frame = requestAnimationFrame(tick)
        }
        tick()
        return () => cancelAnimationFrame(frame)
    }, [startedAt, staticResult, settled])
    const time = staticResult || settled ? VICTORY_DURATION :
        victoryCueTime(startedAt, Date.now())
    const resultVisible = staticResult || settled || time === VICTORY_DURATION
    return <div className="sk-match-victory" aria-label="Match victory presentation">
        <VictoryScene profile={profile} time={time} reason={cue.reason} reduced={reduced}
            compact={persistentResult} staticResult={staticResult} ready={ready} error={error} onReady={setReady} onUnavailable={setError}/>
        {persistentResult ? resultVisible ? <>
            <VictoryFireworks playerId={playerId} reduced={reduced} automatic claimAutomatic={claimFireworks}/>
            <div className="sk-match-victory-actions sk-match-result-actions">
                {onBackToBoard && <button type="button" onClick={onBackToBoard}>Back to board</button>}
                {onPlayAgain && <button type="button" disabled={playAgainDisabled} onClick={onPlayAgain}>{playAgainLabel}</button>}
                {onLeave && <button type="button" disabled={leaveDisabled} onClick={onLeave}>Leave room</button>}
            </div>
        </> : <div className="sk-match-victory-actions sk-match-skip-action">
            <button type="button" onClick={onSkip}>Skip celebration</button>
        </div> : <div className="sk-match-victory-actions">
            <button type="button" onClick={() => onViewModeChange(viewMode === '3d' ? '2d' : '3d')}>Switch to {viewMode === '3d' ? '2D' : '3D'} view</button>
            <button type="button" onClick={onSkip}>{staticResult ? 'Continue to result' : 'Skip celebration'}</button>
        </div>}
        {resultError && <p className="sk-match-victory-fallback" role="alert">{resultError}</p>}
        {(error || ready === false) && <p className="sk-match-victory-fallback" role="status">3D celebration unavailable. Showing the match result.</p>}
    </div>
}
