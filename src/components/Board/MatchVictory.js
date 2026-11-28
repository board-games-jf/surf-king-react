import React, { useEffect, useMemo, useState } from 'react'
import VictoryScene from '../../map/views/Board3D/VictoryScene'
import { resolveBoardSurferStyle } from '../../map/views/Board3D/surferStyle'
import { readLocalSurferProfiles } from '../../map/views/Board3D/localSurferProfiles'
import { victoryCueTime } from '../../game/victoryPresentation'

// Presentation only. The match is already finished; the queue owns completion.
export default function MatchVictory({ cue, startedAt, reduced, viewMode, onViewModeChange, onSkip }) {
    const [ready, setReady] = useState(null)
    const [error, setError] = useState(null)
    const playerId = String(cue.playerId)
    const profile = useMemo(() => {
        const style = resolveBoardSurferStyle(playerId, readLocalSurferProfiles()[playerId])
        return { playerId, character: style.character, boardType: style.boardType }
    }, [playerId])
    const staticResult = reduced || viewMode !== '3d' || cue.reason !== 'beach' || !!error
    const [sample, setSample] = useState(() => victoryCueTime(startedAt, Date.now(), reduced))
    useEffect(() => {
        if (staticResult || startedAt == null) return
        let frame
        const tick = () => {
            setSample(victoryCueTime(startedAt, Date.now()))
            frame = requestAnimationFrame(tick)
        }
        tick()
        return () => cancelAnimationFrame(frame)
    }, [startedAt, staticResult])
    const time = staticResult ? victoryCueTime(startedAt, Date.now(), true) :
        Math.max(sample, victoryCueTime(startedAt, Date.now()))
    return <div className="sk-match-victory" aria-label="Match victory presentation">
        <VictoryScene profile={profile} time={time} reason={cue.reason} reduced={reduced}
            staticResult={staticResult} ready={ready} error={error} onReady={setReady} onUnavailable={setError}/>
        <div className="sk-match-victory-actions">
            <button type="button" onClick={() => onViewModeChange(viewMode === '3d' ? '2d' : '3d')}>Switch to {viewMode === '3d' ? '2D' : '3D'} view</button>
            <button type="button" onClick={onSkip}>{staticResult ? 'Continue to result' : 'Skip celebration'}</button>
        </div>
        {error && <p className="sk-match-victory-fallback" role="status">3D celebration unavailable. Showing the match result.</p>}
    </div>
}
