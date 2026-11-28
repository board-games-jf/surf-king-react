import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BOARD_TYPES, CHARACTER_TYPES, resolveBoardSurferStyle } from '../../map/views/Board3D/surferStyle'
import { normalizeLocalPlayerId, readLocalSurferProfiles } from '../../map/views/Board3D/localSurferProfiles'
import Board3D from '../../map/views/Board3D/Board3D'
import {
  CATALOG_TOOLS,
  OBSTACLE_TYPES,
  createBoardCatalog,
  createEmptyBoardCatalog,
  createCatalogSnapshot,
  placeCatalogAsset,
  setCatalogSurferFallen,
  nearbyCatalogCell,
  catalogJumpTarget,
  jumpCatalogSurfer,
  catalogCurrentRoute,
  catalogChangePlan,
  applyCatalogChange,
} from './catalogState'
import { cardArt } from '../../components/Board/r1CardArt'
import R1Card from '../../components/Board/R1Card'
import '../../components/Board/R1Hud.css'
import './BoardCatalogPage.css'
import VictoryStudio from './VictoryStudio'
import StudioWorkspace, { StudioLibrary } from './StudioWorkspace'
import { STUDIO_GROUPS, studioSelection } from './studioLibraryState'

const SURFER_COLORS = ['Orange', 'Coral', 'Teal', 'Blue', 'Yellow', 'Purple', 'Green']

export default function BoardCatalogPage({ animationStudio = false }) {
  const [studioItem, setStudioItem] = useState('surfer-idle')
  const [studioSearch, setStudioSearch] = useState('')
  const [sceneEpoch, setSceneEpoch] = useState(0)
  const [selectedCard, setSelectedCard] = useState('Sunburn')
  const [sunburnPreview, setSunburnPreview] = useState(null)
  const [bigWavePreview, setBigWavePreview] = useState(null)
  const [amuletPreview, setAmuletPreview] = useState(null)
  const [stonePreview, setStonePreview] = useState(null)
  const [stormPreview, setStormPreview] = useState(null)
  const [cyclonePreview, setCyclonePreview] = useState(null)
  const [islandPreview, setIslandPreview] = useState(null)
  const [energyPreview, setEnergyPreview] = useState(null)
  const [lifeguardPreview, setLifeguardPreview] = useState(null)
  const [jumpPreview, setJumpPreview] = useState(null)
  const [currentPreview, setCurrentPreview] = useState(null)
  const [changePreview, setChangePreview] = useState(null)
  const [hangLoosePreview, setHangLoosePreview] = useState(null)
  const [activeProtections, setActiveProtections] = useState({})
  const location = useLocation()
  const selectedProfilePlayer = normalizeLocalPlayerId(location.state?.athletePlayerId)
  const requestedType = location.state?.athleteBoardType
  const athleteBoardType = BOARD_TYPES.includes(requestedType) ? requestedType : null
  const [catalog, setCatalog] = useState(createBoardCatalog)
  const [tool, setTool] = useState('Inspect')
  const [surferId, setSurferId] = useState(selectedProfilePlayer ?? (location.state?.athleteCharacter === 'female' ? '1' : '0'))
  const requestedCharacter = location.state?.athleteCharacter
  const [studioProfiles, setStudioProfiles] = useState(() => {
    if (!animationStudio) return null
    const profiles = readLocalSurferProfiles()
    if (!athleteBoardType && !CHARACTER_TYPES.includes(requestedCharacter)) return profiles
    const style = resolveBoardSurferStyle(surferId, profiles[surferId])
    return { ...profiles, [surferId]: {
      character: CHARACTER_TYPES.includes(requestedCharacter) ? requestedCharacter : style.character,
      boardType: athleteBoardType || style.boardType
    } }
  })
  const [selectedCellId, setSelectedCellId] = useState(() =>
    selectedProfilePlayer !== null
      ? catalog.surfers[selectedProfilePlayer] ?? null
      : ['male', 'female'].includes(requestedCharacter)
      ? catalog.surfers[requestedCharacter === 'male' ? '0' : '1'] ?? null
      : null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!lifeguardPreview) return
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 2700
    const timer = window.setTimeout(() => {
      setCatalog(current => setCatalogSurferFallen(current, lifeguardPreview.playerId, false))
    }, delay)
    return () => window.clearTimeout(timer)
  }, [lifeguardPreview])

  useEffect(() => {
    if (!currentPreview) return
    const { playerId, route } = currentPreview
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = window.setTimeout(() => {
      if (route.length < 2) return
      setCatalog(current => {
        const destination = route[1]
        if (current.surfers[playerId] !== route[0] || current.fallen?.[playerId] || current.obstacles[destination] || Object.values(current.surfers).includes(destination)) return current
        return placeCatalogAsset(current, destination, 'Surfer', playerId)
      })
    }, reduced ? 150 : 1100)
    const finish = window.setTimeout(() => setCurrentPreview(null), reduced ? 400 : 2500)
    return () => { window.clearTimeout(step); window.clearTimeout(finish) }
  }, [currentPreview])

  const snapshot = useMemo(
    () => {
      const result = createCatalogSnapshot(catalog, selectedCellId)
      result.players = result.players.map(player => ({ ...player, previewProtection: activeProtections[player.id] || null }))
      return result
    },
    [catalog, selectedCellId, activeProtections]
  )
  const onCellSelect = useCallback((id) => {
    setSelectedCellId(id)
    setCatalog(current => placeCatalogAsset(current, id, tool, surferId))
  }, [tool, surferId])

  const focusCell = (id) => {
    setTool('Inspect')
    setSelectedCellId(id)
  }
  const clearPreviewEvents = () => {
    setSunburnPreview(null); setBigWavePreview(null); setAmuletPreview(null); setStonePreview(null)
    setStormPreview(null); setCyclonePreview(null); setIslandPreview(null); setEnergyPreview(null)
    setLifeguardPreview(null); setJumpPreview(null); setCurrentPreview(null); setChangePreview(null); setHangLoosePreview(null)
  }
  const reset = () => {
    if (animationStudio) { clearPreviewEvents(); setSceneEpoch(value => value + 1) }
    setActiveProtections({})
    setLifeguardPreview(null)
    setCurrentPreview(null)
    setCatalog(createBoardCatalog())
    setTool('Inspect')
    setSelectedCellId(null)
    setError(null)
  }
  const clear = () => {
    if (animationStudio) { clearPreviewEvents(); setSceneEpoch(value => value + 1); setError(null) }
    setActiveProtections({})
    setLifeguardPreview(null)
    setCurrentPreview(null)
    setCatalog(createEmptyBoardCatalog())
    setTool('Inspect')
    setSelectedCellId(null)
  }

  const stoneCell = Object.keys(catalog.obstacles).find(id => catalog.obstacles[id] === 'Stone')
  const stormCell = Object.keys(catalog.obstacles).find(id => catalog.obstacles[id] === 'Storm')
  const cycloneCell = Object.keys(catalog.obstacles).find(id => catalog.obstacles[id] === 'Cyclone')
  const islandCell = Object.keys(catalog.obstacles).find(id => catalog.obstacles[id] === 'Island')
  const changePlan = catalogChangePlan(catalog, surferId)
  const currentRoute = catalogCurrentRoute(catalog, surferId)
  const jumpTarget = catalogJumpTarget(catalog, surferId)
  const nearby = nearbyCatalogCell(catalog, surferId)
  const previewGlide = () => {
    if (nearby === null) return
    focusCell(nearby)
    setCatalog(current => placeCatalogAsset(current, nearby, 'Surfer', surferId))
  }
  const previewMotion = fallen => {
    focusCell(catalog.surfers[surferId])
    setCatalog(current => setCatalogSurferFallen(current, surferId, fallen))
  }

  const selectedObject = selectedCellId === null ? null
    : snapshot.players.find(player => player.cellId === selectedCellId)
      ? 'Surfer ' + (Number(snapshot.players.find(player => player.cellId === selectedCellId).id) + 1)
      : catalog.obstacles[selectedCellId] || 'Empty'


  const selection = studioSelection(studioItem)
  const studioStyle = resolveBoardSurferStyle(surferId, studioProfiles?.[surferId])
  const changeStudioProfile = (id, character, boardType) => {
    clearPreviewEvents()
    setError(null)
    setSurferId(id)
    setStudioProfiles(current => {
      const existing = current?.[id]
      if (existing?.character === character && existing?.boardType === boardType) return current
      return { ...current, [id]: { character, boardType } }
    })
  }
  const selectStudioItem = id => {
    const item = studioSelection(id)
    if ((item.group === 'victory') !== (selection.group === 'victory')) { clearPreviewEvents(); setError(null) }
    setStudioItem(item.id)
    if (item.card) setSelectedCard(item.card)
    if (item.tool) setTool(item.tool)
    else setTool('Inspect')
  }
  const library = <StudioLibrary selected={selection.id} query={studioSearch} onQuery={setStudioSearch} onSelect={selectStudioItem} />
  const cardDisabled = !['Sunburn', 'Big wave', 'Tsunami', 'Amulet', 'Stone', 'Storm', 'Cyclone', 'Island', 'Energy x2', 'Lifeguard float', 'Jumping', 'Surf Current', 'Change', 'Hang loose'].includes(selectedCard) || (selectedCard === 'Stone' ? stoneCell === undefined : selectedCard === 'Storm' ? stormCell === undefined : selectedCard === 'Cyclone' ? cycloneCell === undefined : selectedCard === 'Island' ? islandCell === undefined : selectedCard === 'Jumping' ? jumpTarget === null : selectedCard === 'Surf Current' ? currentRoute.length === 0 || !!currentPreview : selectedCard === 'Change' ? !changePlan : !Number.isInteger(catalog.surfers[surferId]) || (selectedCard === 'Lifeguard float' && !catalog.fallen?.[surferId]))
  const playCard = () => { if (selectedCard === 'Stone') { focusCell(Number(stoneCell)); setStonePreview({ cellId: Number(stoneCell) }) } else if (selectedCard === 'Storm') { focusCell(Number(stormCell)); setStormPreview({ cellId: Number(stormCell) }) } else if (selectedCard === 'Cyclone') { focusCell(Number(cycloneCell)); setCyclonePreview({ cellId: Number(cycloneCell) }) } else if (selectedCard === 'Island') { focusCell(Number(islandCell)); setIslandPreview({ cellId: Number(islandCell) }) } else if (selectedCard === 'Jumping') { focusCell(jumpTarget); setCatalog(current => jumpCatalogSurfer(current, surferId)); setJumpPreview({ playerId: surferId }) } else if (selectedCard === 'Surf Current') { focusCell(currentRoute[currentRoute.length - 1]); setCatalog(current => placeCatalogAsset(current, currentRoute[0], 'Surfer', surferId)); setCurrentPreview({ playerId: surferId, route: currentRoute }) } else if (selectedCard === 'Change') { focusCell(changePlan.origin); setCatalog(current => applyCatalogChange(current, changePlan)); setChangePreview(changePlan) } else { focusCell(catalog.surfers[surferId]); if (selectedCard === 'Hang loose' || selectedCard === 'Amulet') setActiveProtections(current => ({ ...current, [surferId]: selectedCard })); (selectedCard === 'Hang loose' ? setHangLoosePreview : selectedCard === 'Sunburn' ? setSunburnPreview : selectedCard === 'Amulet' ? setAmuletPreview : selectedCard === 'Energy x2' ? setEnergyPreview : selectedCard === 'Lifeguard float' ? setLifeguardPreview : setBigWavePreview)({ playerId: surferId, tsunami: selectedCard === 'Tsunami' }) } }
  const cardHint = selectedCard === 'Hang loose' ? 'Hang Loose: shaka symbol and protective dome preview.' : selectedCard === 'Sunburn' ? 'Sunburn: −1 energy. The displayed amount is a preview example.' : selectedCard === 'Big wave' ? 'Big wave: up to −2 energy. The displayed amount is a preview example.' : selectedCard === 'Tsunami' ? 'Tsunami: up to −3 energy. The displayed amount is a preview example.' : selectedCard === 'Amulet' ? 'Amulet: protection against attacks and Change until your next turn. Visual activation preview.' : selectedCard === 'Stone' ? (stoneCell === undefined ? 'Place a Stone on the board to preview its arrival.' : 'Stone: placement preview. Entry costs 1 energy and removes the stone.') : selectedCard === 'Storm' ? (stormCell === undefined ? 'Place a Storm on the board to preview its arrival.' : 'Storm: placement preview. Entering costs 1 energy.') : selectedCard === 'Cyclone' ? (cycloneCell === undefined ? 'Place a Cyclone on the board to preview its arrival.' : 'Cyclone: formation preview. Entry redirects to a random free neighboring hex.') : selectedCard === 'Island' ? (islandCell === undefined ? 'Place an Island on the board to preview its arrival.' : 'Island: sand emerges and palms grow. Entry restores 2 energy.') : selectedCard === 'Energy x2' ? 'Energy x2: gain up to 2 energy (maximum 5). The displayed amount is a preview example.' : selectedCard === 'Lifeguard float' ? (catalog.fallen?.[surferId] ? 'Lifeguard float: recover with 3 energy. Visual preview.' : 'Prepare a fallen surfer first to preview the rescue.') : selectedCard === 'Jumping' ? (jumpTarget === null ? 'Place a hazard next to a standing surfer to preview Jumping.' : 'Jumping: a wave launches the surfer onto the neighboring hazard without triggering it.') : selectedCard === 'Surf Current' ? (currentRoute.length ? 'Surf Current: preview up to two neighboring steps with a flowing wake.' : 'Place a standing surfer near an empty hex to preview Surf Current.') : selectedCard === 'Change' ? (changePlan ? 'Change: preview a nearby two-surfer position exchange.' : 'Place two standing surfers to preview Change.') : selectedCard + ': animation not available yet.'

  if (animationStudio && selection.group === 'victory') return <VictoryStudio
    initialPlayer={surferId} initialBoardType={studioStyle.boardType} initialCharacter={studioStyle.character}
    previewProfiles={studioProfiles} onAppearanceChange={changeStudioProfile}
    library={library} clip={selection.id} onClose={() => selectStudioItem('surfer-idle')} />

  if (animationStudio) {
    const isPlaced = Number.isInteger(catalog.surfers[surferId])
    const motionActions = {
      'surfer-idle': { label: 'Focus surfer', disabled: !isPlaced, run: () => focusCell(catalog.surfers[surferId]), hint: 'Idle carving runs continuously on the board.' },
      'surfer-glide': { label: 'Play glide', disabled: nearby === null, run: previewGlide, hint: 'Moves the selected standing surfer to a nearby free hex.' },
      'surfer-fall': { label: 'Play fall', disabled: !isPlaced || !!catalog.fallen?.[surferId], run: () => previewMotion(true), hint: 'Use Recovery to stand up before repeating a fall.' },
      'surfer-recovery': { label: 'Play recovery', disabled: !catalog.fallen?.[surferId], run: () => previewMotion(false), hint: 'Use Fall off board first if the surfer is standing.' },
    }
    const motion = motionActions[selection.id]
    const isCard = selection.group === 'cards' || !!selection.card
    const primary = isCard ? { label: 'Play ' + selectedCard, disabled: cardDisabled, run: playCard, hint: cardHint } : motion
    const inspector = <>
      <div className="studio-section-label">Selection</div>
      <h2>{selection.label}</h2>
      {isCard && <div className="studio-card-preview"><R1Card name={selectedCard} /></div>}
      {primary && <p aria-live="polite">{primary.hint}</p>}
      {selection.id === 'environment-shark' && <p>Ambient shark motion runs continuously. Select Shark, then click a hex to place it; no standalone attack animation is implemented.</p>}
      {selection.group === 'environment' && selection.tool && <button className="studio-secondary" type="button" onClick={() => setTool(selection.tool)}>Place {selection.tool} on board</button>}
      {activeProtections[surferId] && <button className="studio-secondary" type="button" onClick={() => setActiveProtections(current => { const next = { ...current }; delete next[surferId]; return next })}>Clear protection preview</button>}
      <div className="board-catalog-divider" />
      <div className="studio-section-label">Character &amp; target</div>
      <div>
            <label className="board-catalog-surfer">
              Surfer variant
              <select value={surferId} onChange={event => setSurferId(event.target.value)}>
                {SURFER_COLORS.map((label, id) => (
                  <option key={label} value={String(id)}>{id + 1} · {label}</option>
                ))}
              </select>
            </label>
          </div>
      <label className="board-catalog-surfer">Character<select value={studioStyle.character} onChange={event => changeStudioProfile(surferId, event.target.value, studioStyle.boardType)}>{CHARACTER_TYPES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="board-catalog-surfer">Surfboard<select value={studioStyle.boardType} onChange={event => changeStudioProfile(surferId, studioStyle.character, event.target.value)}>{BOARD_TYPES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <p className="board-catalog-help">Preview only. Board color follows player identity; hair, skin and clothing are baked into the selected model.</p>
      <div className="studio-inline-actions">
        <button type="button" disabled={!isPlaced} onClick={() => focusCell(catalog.surfers[surferId])}>Focus surfer</button>
        <button type="button" onClick={() => setTool('Surfer')}>Place / move</button>
      </div>
      {selection.id === 'surfer-recovery' || (isCard && selectedCard === 'Lifeguard float') ? <button className="studio-secondary" type="button" disabled={!isPlaced || !!catalog.fallen?.[surferId]} onClick={() => previewMotion(true)}>Prepare fallen surfer</button> : null}
      {selection.group === 'cards' && <details className="studio-details"><summary>Card hand interaction</summary>
        <p>Hover or focus a card to review the existing hand animation.</p>
        <div className="r1-floating-hud animation-studio-cards"><div className="r1-hand">
          {Object.keys(cardArt).map(name => <R1Card key={name} name={name} interactive aria-pressed={selectedCard === name} style={{ '--r1-fan-angle': '0deg' }} onClick={() => selectStudioItem(STUDIO_GROUPS.find(group => group.id === 'cards').items.find(item => item.card === name).id)} />)}
        </div></div></details>}
      <details key={selection.group === 'scene' ? 'scene' : 'other'} className="studio-details" open={selection.group === 'scene' ? true : undefined}>
        <summary>Scene setup &amp; objects</summary>
        <p>Choose a tool and click a hex. Inspect focuses its contents.</p>
        <div className="board-catalog-tools" role="group" aria-label="Catalog tool">
            {CATALOG_TOOLS.map(id => (
              <button key={id} type="button" aria-pressed={tool === id}
                onClick={() => setTool(id)}>{id}</button>
            ))}
          </div>
        <div className="board-catalog-selected" aria-live="polite">
            {selectedCellId === null
              ? 'No hex selected'
              : 'Hex ' + (selectedCellId + 1) + ' · ' + selectedObject}
          </div>
          <div className="board-catalog-actions">
            <button type="button" onClick={reset}>Reset showcase</button>
            <button type="button" onClick={clear}>Clear board</button>
          </div>
          <div className="board-catalog-divider" />
          <h3>Find on the board</h3>
          <p className="board-catalog-help">Select a model to center the camera on its current hex.</p>
          <div className="board-catalog-locations">
            {OBSTACLE_TYPES.map(type => {
              const cells = Object.entries(catalog.obstacles).filter(([, value]) => value === type)
              return (
                <div className="board-catalog-location" key={type}>
                  <span>{type}</span>
                  {cells.length ? (
                    <button type="button" onClick={() => focusCell(Number(cells[0][0]))}>
                      Hex {Number(cells[0][0]) + 1}{cells.length > 1 ? ' (+' + (cells.length - 1) + ')' : ''}
                    </button>
                  ) : <span className="board-catalog-muted">Not placed</span>}
                </div>
              )
            })}
            {Object.entries(catalog.surfers).map(([id, cellId]) => (
              <div className="board-catalog-location" key={'surfer-' + id}>
                <span>Surfer {Number(id) + 1}</span>
                <button type="button" onClick={() => focusCell(cellId)}>Hex {cellId + 1}</button>
              </div>
            ))}
          </div>
      </details>
      <p className="board-catalog-disclaimer">Preview only. No match rules are executed.</p>
    </>
    return <StudioWorkspace library={library} title={selection.label}
      viewport={<><Board3D
            key={sceneEpoch}
            previewFemaleAthlete
            previewProfiles={studioProfiles}
            snapshot={snapshot}
            sunburnPreview={sunburnPreview}
            bigWavePreview={bigWavePreview}
            amuletPreview={amuletPreview}
            stonePreview={stonePreview}
            stormPreview={stormPreview}
            cyclonePreview={cyclonePreview}
            islandPreview={islandPreview}
            energyPreview={energyPreview}
            lifeguardPreview={lifeguardPreview}
            jumpPreview={jumpPreview}
            currentPreview={currentPreview}
            changePreview={changePreview}
            hangLoosePreview={hangLoosePreview}
            onCellSelect={onCellSelect}
            onUnavailable={setError}
            focusCellId={tool === 'Inspect' ? selectedCellId : null}
          />{error && <div className="board-catalog-error" role="alert">{error}</div>}</>}
      inspector={inspector}
      transport={<div className="studio-transport-row">
        <div><strong>{selection.label}</strong><small>{primary ? 'Effect preview' : 'Scene editing / ambient motion'}</small></div>
        {primary && <button className="studio-primary" type="button" disabled={primary.disabled} onClick={primary.run}>▶ {primary.label}</button>}
        <button type="button" onClick={reset}>Reset showcase</button>
      </div>} />
  }

  return (
    <main className="board-catalog">
      <header className="board-catalog-header">
        <div>
          <Link to="/">← Home</Link>
          <h1>{animationStudio ? 'Surf King · Animation studio' : 'Surf King · 3D board catalog'}</h1>
          <p>Preview the actual game board and models. This is a design sandbox, not a match.</p>
        </div>
        <div className="board-catalog-header-links">
          <Link to="/obstacles">Individual models</Link>
          <Link to="/customize">Customize surfer</Link>
          <Link to="/local">Local game</Link>
        </div>
      </header>

      <div className="board-catalog-layout">
        <section className="board-catalog-stage" aria-label="Interactive 3D board catalog">
          <Board3D
            previewFemaleAthlete
            athleteBoardType={athleteBoardType}
            snapshot={snapshot}
            sunburnPreview={sunburnPreview}
            bigWavePreview={bigWavePreview}
            amuletPreview={amuletPreview}
            stonePreview={stonePreview}
            stormPreview={stormPreview}
            cyclonePreview={cyclonePreview}
            islandPreview={islandPreview}
            energyPreview={energyPreview}
            lifeguardPreview={lifeguardPreview}
            jumpPreview={jumpPreview}
            currentPreview={currentPreview}
            changePreview={changePreview}
            hangLoosePreview={hangLoosePreview}
            onCellSelect={onCellSelect}
            onUnavailable={setError}
            focusCellId={tool === 'Inspect' ? selectedCellId : null}
          />
          {error && <div className="board-catalog-error" role="alert">{error}</div>}
        </section>

        <aside className="board-catalog-panel" aria-label="Catalog controls">
          <div className="board-catalog-panel-top">
            <h2>Place &amp; inspect</h2>
            <p>Choose a tool, then tap a hex. Inspect mode zooms to its contents.</p>
            <button type="button" onClick={() => { setSurferId('1'); focusCell(catalog.surfers['1']) }}
              disabled={!Number.isInteger(catalog.surfers['1'])}>
              Focus on the selected female surfer
            </button>
            <button type="button" onClick={() => { setSurferId('0'); focusCell(catalog.surfers['0']) }}
              disabled={!Number.isInteger(catalog.surfers['0'])}>
              Focus on the selected male surfer
            </button>
            <p>Both selected models on the actual board. Player board colors stay unique.</p>
          </div>
          <div className="board-catalog-tools" role="group" aria-label="Catalog tool">
            {CATALOG_TOOLS.map(id => (
              <button key={id} type="button" aria-pressed={tool === id}
                onClick={() => setTool(id)}>{id}</button>
            ))}
          </div>
          <fieldset className="board-catalog-actions">
            <legend>Surfer animation preview</legend>
            <p>Idle carving runs continuously. Select a surfer below, then replay movement, fall and recovery.</p>
            <button type="button" disabled={!Number.isInteger(catalog.surfers[surferId]) || !!catalog.fallen?.[surferId]} onClick={() => previewMotion(true)}>Fall off board</button>
            <button type="button" disabled={!catalog.fallen?.[surferId]} onClick={() => previewMotion(false)}>Get back on board</button>
            <button type="button" disabled={nearby === null} onClick={previewGlide}>Glide to nearby hex</button>
            <button type="button" onClick={() => setTool('Surfer')}>Move surfer</button>
          </fieldset>
          <div>
            <label className="board-catalog-surfer">
              Surfer variant
              <select value={surferId} onChange={event => setSurferId(event.target.value)}>
                {SURFER_COLORS.map((label, id) => (
                  <option key={label} value={String(id)}>{id + 1} · {label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="board-catalog-selected" aria-live="polite">
            {selectedCellId === null
              ? 'No hex selected'
              : 'Hex ' + (selectedCellId + 1) + ' · ' + selectedObject}
          </div>
          <div className="board-catalog-actions">
            <button type="button" onClick={reset}>Reset showcase</button>
            <button type="button" onClick={clear}>Clear board</button>
          </div>
          <div className="board-catalog-divider" />
          <h3>Find on the board</h3>
          <p className="board-catalog-help">Select a model to center the camera on its current hex.</p>
          <div className="board-catalog-locations">
            {OBSTACLE_TYPES.map(type => {
              const cells = Object.entries(catalog.obstacles).filter(([, value]) => value === type)
              return (
                <div className="board-catalog-location" key={type}>
                  <span>{type}</span>
                  {cells.length ? (
                    <button type="button" onClick={() => focusCell(Number(cells[0][0]))}>
                      Hex {Number(cells[0][0]) + 1}{cells.length > 1 ? ' (+' + (cells.length - 1) + ')' : ''}
                    </button>
                  ) : <span className="board-catalog-muted">Not placed</span>}
                </div>
              )
            })}
            {Object.entries(catalog.surfers).map(([id, cellId]) => (
              <div className="board-catalog-location" key={'surfer-' + id}>
                <span>Surfer {Number(id) + 1}</span>
                <button type="button" onClick={() => focusCell(cellId)}>Hex {cellId + 1}</button>
              </div>
            ))}
          </div>
          <p className="board-catalog-disclaimer">
            Initial placements are illustrative. No turns, card effects or game rules are executed here.
          </p>
        </aside>
      </div>
    </main>
  )
}
