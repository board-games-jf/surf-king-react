import React, { useEffect, useMemo, useState } from 'react'
import Board3D from '../../map/views/Board3D/Board3D'
import { BOARD_TYPES, CHARACTER_TYPES } from '../../map/views/Board3D/surferStyle'
import { readLocalSurferProfiles, normalizeLocalPlayerId } from '../../map/views/Board3D/localSurferProfiles'
import { resolveBoardSurferStyle } from '../../map/views/Board3D/riggedBoardSurfers'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import cardBack from '../../assets/cards/r1/cardback.webp'
import { createVictorySnapshot, nextVictoryStage, victoryWinnerName, VICTORY_TIMING } from './victoryStudioState'
import './VictoryStudio.css'

const LABELS = { ready: 'Ready for the final wave', wave: 'The final wave', arrival: 'Ride into glory', celebrate: 'Champion of the beach', result: 'Victory' }
const ignoreCell = () => {}

export default function VictoryStudio({ initialPlayer, initialBoardType, initialCharacter, onClose }) {
  const [saved] = useState(readLocalSurferProfiles)
  const [playerId, setPlayerId] = useState(() => normalizeLocalPlayerId(initialPlayer) ?? '0')
  const [character, setCharacter] = useState(() => CHARACTER_TYPES.includes(initialCharacter) ? initialCharacter : resolveBoardSurferStyle(playerId, saved[playerId]).character)
  const [boardType, setBoardType] = useState(() => BOARD_TYPES.includes(initialBoardType) ? initialBoardType : resolveBoardSurferStyle(playerId, saved[playerId]).boardType)
  const [name, setName] = useState('')
  const [stage, setStage] = useState('ready')
  const [ready, setReady] = useState(null)
  const [error, setError] = useState(null)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const profile = useMemo(() => ({ playerId, character, boardType }), [playerId, character, boardType])
  const snapshot = useMemo(() => createVictorySnapshot(playerId, stage), [playerId, stage])
  const winner = victoryWinnerName(name, playerId)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = event => setReduced(event.matches)
    query.addEventListener?.('change', change)
    return () => query.removeEventListener?.('change', change)
  }, [])
  useEffect(() => {
    if (!VICTORY_TIMING[stage]) return
    if (reduced) { setStage('result'); return }
    const timer = window.setTimeout(() => setStage(current => nextVictoryStage(current)), VICTORY_TIMING[stage])
    return () => window.clearTimeout(timer)
  }, [stage, reduced])
  const reset = () => { setStage('ready'); setReady(null); setError(null) }
  const choosePlayer = id => {
    if (id === playerId) return
    const style = resolveBoardSurferStyle(id, saved[id])
    reset(); setPlayerId(id); setCharacter(style.character); setBoardType(style.boardType); setName('')
  }
  const play = () => setStage(reduced ? 'result' : 'wave')
  const playing = !!VICTORY_TIMING[stage]
  return (
    <main className="board-catalog victory-studio">
      <header className="board-catalog-header">
        <div><button type="button" onClick={onClose}>← Animation Studio</button><h1>Surf King · Victory Celebration</h1><p>Live 3D art prototype · no match or profile changes.</p></div>
      </header>
      <div className="board-catalog-layout">
        <section className="board-catalog-stage victory-stage" aria-label="Victory scene">
          <Board3D key={playerId + ':' + character + ':' + boardType} snapshot={snapshot} studioProfile={profile}
            onCellSelect={ignoreCell} onStudioReady={setReady} onUnavailable={setError} />
          <div className="victory-vignette" aria-hidden="true" />
          {stage === 'result' ? <div className="victory-result" role="status" style={{ '--victory-player-color': PLAYER_BOARD_COLORS[Number(playerId)] }}>
            <img src={cardBack} alt="Surf King official crown and wave emblem" />
            <span className="victory-eyebrow">BEACH CHAMPION</span>
            <strong>{winner} wins!</strong>
            <span className="victory-rule" />
          </div> : <div className="victory-stage-label" role="status">{LABELS[stage]}</div>}
          {ready === null && !error && <div className="victory-loading" role="status">Loading surfer model…</div>}
          {error && <div className="board-catalog-error" role="alert">{error}</div>}
        </section>
        <aside className="board-catalog-panel victory-controls" aria-label="Victory preview controls">
          <h2>Personalize the winner</h2>
          <label>Player identity<select value={playerId} onChange={e => choosePlayer(e.target.value)}>
            {PLAYER_BOARD_COLORS.map((color, index) => <option key={index} value={String(index)}>Player {index + 1}</option>)}
          </select></label>
          <label>Character<select value={character} onChange={e => { if (e.target.value !== character) { reset(); setCharacter(e.target.value) } }}>
            {CHARACTER_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
          <label>Surfboard<select value={boardType} onChange={e => { if (e.target.value !== boardType) { reset(); setBoardType(e.target.value) } }}>
            {BOARD_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
          <label>Winner name<input value={name} maxLength={40} placeholder={'Player ' + (Number(playerId) + 1)} onChange={e => setName(e.target.value)} /></label>
          <p><span className="victory-color" style={{ backgroundColor: PLAYER_BOARD_COLORS[Number(playerId)] }} /> Board color follows player identity. Hair, skin and clothing use the current athlete asset.</p>
          {ready === false && <p role="status">The athlete asset did not load. A procedural fallback is shown; model and pose fidelity cannot be reviewed.</p>}
          <div className="victory-buttons">
            <button type="button" disabled={ready === null || !!error || playing} onClick={play}>{stage === 'result' ? 'Replay victory' : 'Play victory'}</button>
            <button type="button" disabled={!playing} onClick={() => setStage('result')}>Skip to result</button>
            <button type="button" onClick={() => setStage('ready')}>Reset scene</button>
          </div>
          {reduced && <p>Reduced motion is enabled. Play opens the final result directly.</p>}
          <p className="board-catalog-disclaimer">Studio prototype only. Art fidelity, camera framing and model contact still require visual review.</p>
        </aside>
      </div>
    </main>
  )
}
