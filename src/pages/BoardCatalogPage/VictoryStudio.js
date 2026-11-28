import React, { useEffect, useMemo, useState } from 'react'
import Board3D from '../../map/views/Board3D/Board3D'
import { BOARD_TYPES, CHARACTER_TYPES, resolveBoardSurferStyle } from '../../map/views/Board3D/surferStyle'
import { readLocalSurferProfiles, normalizeLocalPlayerId } from '../../map/views/Board3D/localSurferProfiles'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import cardBack from '../../assets/cards/r1/cardback.webp'
import { createVictorySnapshot, victoryWinnerName, victoryStageAt, victoryClipRange, advanceVictoryTime, VICTORY_DURATION, VICTORY_REVEAL } from './victoryStudioState'
import StudioWorkspace from './StudioWorkspace'
import { studioSelection } from './studioLibraryState'
import { victoryTransitionOpacity, sampleVictoryReveal } from '../../map/views/Board3D/victoryMotion'
import './VictoryStudio.css'

const LABELS = { ready: 'Ready for the final wave', wave: 'The final wave', arrival: 'Ride into glory', celebrate: 'Champion of the beach', result: 'Victory' }
const ignoreCell = () => {}

export default function VictoryStudio({ initialPlayer, initialBoardType, initialCharacter, onClose, library, clip = 'victory-full', previewProfiles = null, onAppearanceChange }) {
  const [saved] = useState(() => previewProfiles ?? readLocalSurferProfiles())
  const [playerId, setPlayerId] = useState(() => normalizeLocalPlayerId(initialPlayer) ?? '0')
  const [character, setCharacter] = useState(() => CHARACTER_TYPES.includes(initialCharacter) ? initialCharacter : resolveBoardSurferStyle(playerId, saved[playerId]).character)
  const [boardType, setBoardType] = useState(() => BOARD_TYPES.includes(initialBoardType) ? initialBoardType : resolveBoardSurferStyle(playerId, saved[playerId]).boardType)
  const [name, setName] = useState('')
  const range = victoryClipRange(clip)
  const [time, setTime] = useState(range[0])
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [loop, setLoop] = useState(false)
  const stage = victoryStageAt(time)
  const [ready, setReady] = useState(null)
  const [error, setError] = useState(null)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const profile = useMemo(() => ({ playerId, character, boardType }), [playerId, character, boardType])
  const snapshot = useMemo(() => createVictorySnapshot(playerId, stage), [playerId, stage])
  const winner = victoryWinnerName(name, playerId)
  const reveal = sampleVictoryReveal(time, reduced)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = event => setReduced(event.matches)
    query.addEventListener?.('change', change)
    return () => query.removeEventListener?.('change', change)
  }, [])
  useEffect(() => {
    setPlaying(false)
    setTime(range[0])
  }, [range])
  useEffect(() => {
    if (!playing) return
    if (reduced) { setTime(VICTORY_DURATION); setPlaying(false); return }
    let previous = performance.now(), frame
    const tick = now => {
      const delta = Math.max(0, now - previous)
      previous = now
      setTime(current => advanceVictoryTime(current, delta, speed, range, loop))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, loop, range, reduced])
  useEffect(() => {
    if (playing && !loop && time >= range[1]) setPlaying(false)
  }, [playing, time, loop, range])
  const reset = () => { setPlaying(false); setTime(range[0]); setReady(null); setError(null) }
  const choosePlayer = id => {
    if (id === playerId) return
    const style = resolveBoardSurferStyle(id, (previewProfiles ?? saved)[id])
    reset(); setPlayerId(id); setCharacter(style.character); setBoardType(style.boardType); setName('')
    onAppearanceChange?.(id, style.character, style.boardType)
  }
  const play = () => {
    if (playing) { setPlaying(false); return }
    if (reduced) { setTime(VICTORY_DURATION); return }
    if (time >= range[1] || time < range[0]) setTime(range[0])
    setPlaying(true)
  }
  const jumpTo = value => { setPlaying(false); setTime(value) }
  const displayTime = Math.min(range[1], Math.max(range[0], time))
  return <StudioWorkspace library={library} title={studioSelection(clip).label} onClose={onClose}
    viewport={<div className="victory-scene"><Board3D key={playerId + ':' + character + ':' + boardType} snapshot={snapshot} studioProfile={profile} studioTime={time}
            onCellSelect={ignoreCell} onStudioReady={setReady} onUnavailable={setError} />
          <div className="victory-vignette" aria-hidden="true" />
          <div className="victory-foam-transition" aria-hidden="true" style={{ opacity: victoryTransitionOpacity(time, reduced) }} />
          {stage === 'result' ? <><div className="victory-result-shade" aria-hidden="true" style={{ opacity: reveal.backdrop }} /><div className="victory-result" role="status" style={{ '--victory-player-color': PLAYER_BOARD_COLORS[Number(playerId)], '--victory-emblem': reveal.emblem, '--victory-title': reveal.title, '--victory-name': reveal.name, '--victory-emblem-y': (1-reveal.emblem)*14+'px', '--victory-title-y': (1-reveal.title)*10+'px', '--victory-name-y': (1-reveal.name)*12+'px' }}>
            <img src={cardBack} alt="Surf King official crown and wave emblem" />
            <span className="victory-eyebrow">BEACH CHAMPION</span>
            <strong>{winner} wins!</strong>
            <span className="victory-rule" />
          </div></> : null}
          {ready === null && !error && <div className="victory-loading" role="status">Loading surfer model…</div>}
          {error && <div className="board-catalog-error" role="alert">{error}</div>}</div>}
    inspector={<div className="victory-controls studio-victory-inspector">
      <div className="studio-section-label">Character &amp; identity</div>
      <h2>Personalize the winner</h2>
          <label>Player identity<select value={playerId} onChange={e => choosePlayer(e.target.value)}>
            {PLAYER_BOARD_COLORS.map((color, index) => <option key={index} value={String(index)}>Player {index + 1}</option>)}
          </select></label>
          <label>Character<select value={character} onChange={e => { if (e.target.value !== character) { reset(); setCharacter(e.target.value); onAppearanceChange?.(playerId, e.target.value, boardType) } }}>
            {CHARACTER_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
          <label>Surfboard<select value={boardType} onChange={e => { if (e.target.value !== boardType) { reset(); setBoardType(e.target.value); onAppearanceChange?.(playerId, character, e.target.value) } }}>
            {BOARD_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
          <label>Winner name<input value={name} maxLength={40} placeholder={'Player ' + (Number(playerId) + 1)} onChange={e => setName(e.target.value)} /></label>
          <p><span className="victory-color" style={{ backgroundColor: PLAYER_BOARD_COLORS[Number(playerId)] }} /> Board color follows player identity. Hair, skin and clothing use the current athlete asset.</p>
          {ready === false && <p role="status">The athlete asset did not load. A procedural fallback is shown; model and pose fidelity cannot be reviewed.</p>}
      {reduced && <p>Reduced motion is enabled. Play opens the final result directly.</p>}
      <p className="board-catalog-disclaimer">Studio prototype only. Board contact and art fidelity still require visual review.</p>
    </div>}
    transport={<>
      <div className="studio-transport-row">
        <div><strong>{LABELS[stage]}</strong><small>{(time / 1000).toFixed(1)}s / {(VICTORY_DURATION / 1000).toFixed(1)}s</small></div>
        <button className="studio-primary" type="button" disabled={ready === null || !!error} onClick={play}>{playing ? 'Pause' : time >= range[1] ? 'Replay victory' : 'Play victory'}</button>
        <button type="button" disabled={time >= VICTORY_REVEAL} onClick={() => jumpTo(VICTORY_DURATION)}>Skip to result</button>
        <button type="button" onClick={() => jumpTo(range[0])}>Reset scene</button>
        <label className="studio-speed">Speed<select value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          {[.25,.5,1,2].map(value => <option key={value} value={value}>{value}×</option>)}
        </select></label>
        <label className="studio-loop"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> Loop</label>
      </div>
      <input className="studio-timeline" aria-label="Victory timeline" type="range" min={range[0]} max={range[1]} step="10" value={displayTime} onChange={e => jumpTo(Number(e.target.value))} disabled={ready === null || !!error} />
      <div className="studio-markers" aria-label="Victory chapters">
        {[[0,'Wave'],[2400,'Arrival'],[4400,'Celebration'],[VICTORY_REVEAL,'Reveal']].map(([value,label]) => <button key={label} type="button" disabled={value < range[0] || value > range[1]} onClick={() => jumpTo(value)}>{label}</button>)}
      </div>
    </>} />
}
