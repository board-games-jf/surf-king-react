import React, { useMemo } from 'react'
import Board3D from './Board3D'
import { PLAYER_BOARD_COLORS } from '../../../constants/playerBoardColors'
import cardBack from '../../../assets/cards/r1/cardback.webp'
import { createVictorySnapshot, victoryWinnerName } from '../../contract/victorySceneState'
import { VICTORY_DURATION, victoryStageAt, victoryTransitionOpacity, sampleVictoryReveal } from './victoryMotion'
import './VictoryScene.css'

const ignoreCell = () => {}

// The Studio controls time; a match supplies its session-owned playhead.
// A static result never creates a WebGL scene or changes the selected map.
export default function VictoryScene({ profile, time, reduced = false, name = '', reason = 'beach',
    text, staticResult = false, compact = false, ready, error, onReady, onUnavailable }) {
    const playerId = profile.playerId
    const stage = victoryStageAt(staticResult ? VICTORY_DURATION : time)
    const snapshot = useMemo(() => staticResult ? null : createVictorySnapshot(playerId, stage), [playerId, stage, staticResult])
    const reveal = sampleVictoryReveal(staticResult ? VICTORY_DURATION : time, reduced || staticResult)
    const winner = text && !String(name ?? '').trim() ? text('player', { number: Number(playerId) + 1 }) : victoryWinnerName(name, playerId)
    return <div className={'victory-scene' + (staticResult ? ' victory-scene-static' : '') + (compact ? ' victory-scene-compact' : '')}>
        {!staticResult && <>
            <Board3D key={playerId + ':' + profile.character + ':' + profile.boardType}
                snapshot={snapshot} studioProfile={profile} studioTime={time}
                onCellSelect={ignoreCell} onStudioReady={onReady} onUnavailable={onUnavailable}/>
            <div className="victory-vignette" aria-hidden="true"/>
            <div className="victory-foam-transition" aria-hidden="true" style={{ opacity: victoryTransitionOpacity(time, reduced) }}/>
        </>}
        {stage === 'result' && <>
            <div className="victory-result-shade" aria-hidden="true" style={{ opacity: reveal.backdrop }}/>
            <div className="victory-result" role="status" style={{
                '--victory-player-color': PLAYER_BOARD_COLORS[Number(playerId)],
                '--victory-emblem': reveal.emblem, '--victory-title': reveal.title, '--victory-name': reveal.name,
                '--victory-emblem-y': (1-reveal.emblem)*14+'px', '--victory-title-y': (1-reveal.title)*10+'px',
                '--victory-name-y': (1-reveal.name)*12+'px'
            }}>
                <img src={cardBack} alt={text ? text("emblem") : "Surf King official crown and wave emblem"}/>
                {(!compact || reason === 'dominion') && <span className="victory-eyebrow">{text ? text(reason === 'dominion' ? 'dominion' : 'beach') : reason === 'dominion' ? 'LAST SURFER STANDING' : 'BEACH CHAMPION'}</span>}
                <strong>{text ? text('wins', { name: winner }) : winner + ' wins!'}</strong><span className="victory-rule"/>
            </div>
        </>}
        {!staticResult && ready === null && !error && <div className="victory-loading" role="status">{text ? text('loading') : 'Loading surfer model…'}</div>}
        {!staticResult && error && <div className="board-catalog-error" role="alert">{error}</div>}
    </div>
}
