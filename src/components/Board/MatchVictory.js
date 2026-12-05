import React, { useEffect, useMemo, useState } from 'react'
import VictoryFireworks from './VictoryFireworks'
import { Action } from './CoastalPrimitives'
import { useSurfboardHud } from './PlayerControlDock'
import { resultText as t } from './resultText'
import VictoryScene from '../../map/views/Board3D/VictoryScene'
import { resolveBoardSurferStyle } from '../../map/views/Board3D/surferStyle'
import { readLocalSurferProfiles } from '../../map/views/Board3D/localSurferProfiles'
import { VICTORY_DURATION } from '../../map/views/Board3D/victoryMotion'
import { victoryCueTime } from '../../game/victoryPresentation'

// Presentation only. The match is already finished; the queue owns completion.
export default function MatchVictory({ cue, startedAt, reduced, viewMode, onViewModeChange, onSkip, settled = false, forceStatic = false, onPlayAgain, playAgainLabel, playAgainLabelKey = 'playAgain', playAgainDisabled = false, onLeave, onBackToBoard, claimFireworks, leaveDisabled = false, resultError }) {
    const current = useSurfboardHud()
    const ResultAction = current ? Action : LegacyAction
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
    return <div className="sk-match-victory" aria-label={t("presentation")}>
        <VictoryScene profile={profile} time={time} reason={cue.reason} reduced={reduced}
            text={t} compact={persistentResult} staticResult={staticResult} ready={ready} error={error} onReady={setReady} onUnavailable={setError}/>
        {persistentResult ? resultVisible ? <>
            <VictoryFireworks playerId={playerId} reduced={reduced} automatic claimAutomatic={claimFireworks} label={t("fireworks")}/>
            <div className="sk-match-victory-actions sk-match-result-actions">
                {onBackToBoard && <ResultAction tone="secondary" onClick={onBackToBoard}>{t("backToBoard")}</ResultAction>}
                {onPlayAgain && <ResultAction disabled={playAgainDisabled} onClick={onPlayAgain}>{playAgainLabel ?? t(playAgainLabelKey)}</ResultAction>}
                {onLeave && <ResultAction tone="secondary" disabled={leaveDisabled} onClick={onLeave}>{t("leave")}</ResultAction>}
            </div>
        </> : <div className="sk-match-victory-actions sk-match-skip-action">
            <ResultAction tone="secondary" onClick={onSkip}>{t("skip")}</ResultAction>
        </div> : <div className="sk-match-victory-actions">
            <ResultAction tone="secondary" onClick={() => onViewModeChange(viewMode === '3d' ? '2d' : '3d')}>{t('switchView', { view: viewMode === '3d' ? '2D' : '3D' })}</ResultAction>
            <ResultAction onClick={onSkip}>{t(staticResult ? 'continue' : 'skip')}</ResultAction>
        </div>}
        {resultError && <p className="sk-match-victory-fallback" role="alert">{resultError}</p>}
        {(error || ready === false) && <p className="sk-match-victory-fallback" role="status">{t('fallback')}</p>}
    </div>
}

function LegacyAction({ tone, ...props }) { return <button type="button" {...props}/> }

export function ResultReopen({ onClick }) {
    const current = useSurfboardHud()
    const ResultAction = current ? Action : LegacyAction
    return <ResultAction tone="secondary" className="sk-reopen-victory" onClick={onClick}>{t('reopen')}</ResultAction>
}
