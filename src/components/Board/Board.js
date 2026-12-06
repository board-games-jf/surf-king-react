import { editionWinner, editionEnergyCap, classicTargetHighlight, classicCardOptions } from '../../game/editionPresentation'
import { hexNumber } from '../../map/layout/hexNumber'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { HexGrid } from '../HexGrid'
import './Board.css'
import Board3D from '../../map/views/Board3D/Board3D'
import MapCameraControls from '../../map/views/Board3D/MapCameraControls'
import R1Controls from './R1Controls'
import ClassicControls from './ClassicControls'
import TerrainFeedback2D from './TerrainFeedback2D'
import MatchVictory from './MatchVictory'
import AnimatedRiders2D from './AnimatedRiders2D'
import HexInspector from './HexInspector'
import { placeHexInspector } from './r1HexActions'
import { getEditionHexInspection, getClassicHexCommand } from './editionHexInspection'
import { getR1HexFeedback } from './r1HexFeedback'
import { getR1TargetHighlight, r1SelectionTargets, r1SelectionPlayerTargets, r1MandatoryMovement } from './r1TargetHighlight'
import { useSurfboardHud } from './PlayerControlDock'
import { r1Occupants, r1MaxAttackDice, HEX_CAPACITY } from '../../game/r1/SurfKingR1'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { getTargetHighlightStyle, getTargetBlockStyle } from '../../map/contract/targetHighlight'
import { getHexStatus } from '../../map/contract/hexStatus'
import { createPublicMapSnapshot } from '../../map/contract/createPublicMapSnapshot'
import { seaColor } from '../../constants/Colors'
import { CardStone } from '../../game/Cards'
import { DICE_ROLL_MS } from '../../game/actionPresentationTiming'
import { isR1CycloneResolving, projectTerrainSnapshot } from '../../game/terrainPresentation'
import { isVictoryPending } from '../../game/victoryPresentation'
import { useTerrainPlayback } from '../../game/useTerrainPlayback'
import './ResponsivePlayerHud.css'
import DiceTray from './DiceTray'
import { pendingDiceTray, resolvedDiceTray } from './diceTrayModel'


// TODO: Move to another file
const useKeyPress = function (targetKey) {
    const [keyPressed, setKeyPressed] = useState(false)

    function downHandler({ key }) {
        if (key === targetKey) {
            setKeyPressed(true)
        }
    }

    const upHandler = ({ key }) => {
        if (key === targetKey) {
            setKeyPressed(false)
        }
    }

    React.useEffect(() => {
        window.addEventListener('keydown', downHandler)
        window.addEventListener('keyup', upHandler)

        return () => {
            window.removeEventListener('keydown', downHandler)
            window.removeEventListener('keyup', upHandler)
        }
    })

    return keyPressed
}

const Board = ({ G, ctx, moves, viewMode: controlledViewMode, onViewModeChange, botTurn = false, controllers, botAction, terrainPlayback: sessionTerrainPlayback, viewerPlayerId, mapTools, fastBots = false, sessionLocked = false }) => {
    const localTerrainPlayback = useTerrainPlayback(sessionTerrainPlayback ? null : G)
    const terrainPlayback = sessionTerrainPlayback || localTerrainPlayback
    const reducedTerrainMotion = terrainPlayback.reducedMotion
    const visualG = !reducedTerrainMotion ? terrainPlayback.queue[0]?.visualFrame ?? G : G
    const isR1 = G.ruleset === 'R1'
    const explicitMovement = useSurfboardHud()
    const cycloneResolving = isR1CycloneResolving(terrainPlayback)
    const winner = editionWinner(G)
    const energyCap = editionEnergyCap(G)
    const [r1Selection, setR1Selection] = useState(null)
    const [classicSelection, setClassicSelection] = useState(null)
    const [rollingDrop, setRollingDrop] = useState(false)
    const [lastDropOrigin, setLastDropOrigin] = useState(null)
    const dropTimer = useRef(null)
    const dropStartingState = useRef(null)
    useEffect(() => () => clearTimeout(dropTimer.current), [])
    useEffect(() => {
        if (dropTimer.current !== null && dropStartingState.current !== G) {
            clearTimeout(dropTimer.current)
            dropTimer.current = null
            setRollingDrop(false)
        }
    }, [G])
    const startDrop = (cell, dice, target) => {
        if (sessionLocked || dropTimer.current !== null) return
        dropStartingState.current = G
        setRollingDrop([cell, dice, target])
        if (r1Selection?.kind === 'drop') setLastDropOrigin(r1Selection.returnTo || { kind: 'opponents' })
        setR1Selection(null)
        dropTimer.current = setTimeout(() => {
            dropTimer.current = null
            if (isR1) moves.dropIn(cell, dice, target)
            else moves.dropIn(cell)
            setRollingDrop(false)
        }, DICE_ROLL_MS)
    }
    const [r1CardPreview, setR1CardPreview] = useState(null)
    const previewId =
        r1CardPreview?.playerId === ctx.currentPlayer && r1CardPreview?.turn === G.turn ? r1CardPreview.cardId : null
    const previewCard = (cardId) =>
        setR1CardPreview(cardId == null ? null : { cardId, playerId: ctx.currentPlayer, turn: G.turn })
    const targetingLocked = sessionLocked || (isR1 && explicitMovement && (botTurn || rollingDrop || cycloneResolving))
    const r1Targets = isR1 && !targetingLocked ? r1SelectionTargets(G, ctx, r1Selection, explicitMovement) : []
    const r1PlayerTargets = isR1 && !targetingLocked ? r1SelectionPlayerTargets(G, ctx, r1Selection) : []
    const targetHighlight = targetingLocked ? { kind: 'move', cellIds: [], preview: false } : isR1 ? getR1TargetHighlight(G, ctx, r1Selection, previewId, explicitMovement) :
        classicTargetHighlight(G, ctx, classicSelection)
    const hexStatuses = isR1
        ? visualG.cells.map((cell, id) =>
              getHexStatus({
                  id,
                  terrain: cell.obstacle?.Name,
                  count: r1Occupants(visualG, id).length,
                  capacity: HEX_CAPACITY,
                  energy: visualG.players[ctx.currentPlayer]?.energy,
                  highlight: targetHighlight,
              })
          )
        : []
    const [hoveredHex, setHoveredHex] = useState(null)
    const [clickedHex, setClickedHex] = useState(null)
    const [boardAction, setBoardAction] = useState(null)
    const boardPointer = useRef(null)
    const mapRef = useRef(null)
    const inspectionScope =
        ctx.currentPlayer +
        ':' +
        G.turn +
        ':' +
        G.currentMove +
        ':' +
        (r1Selection?.kind || '') +
        ':' +
        (r1Selection?.index ?? '') + ':' + (classicSelection?.cardPos ?? '') + ':' + (classicSelection?.card?.Name ?? '') + ':' + (ctx.phase ?? '')
    const contextualHexId = boardAction?.scope === inspectionScope && !r1Selection ? boardAction.id : null
    const pinnedHexId = contextualHexId ?? (clickedHex?.scope === inspectionScope ? clickedHex.id : null)
    const inspectedHexId = hoveredHex ?? pinnedHexId
    const mapSnapshot = projectTerrainSnapshot(createPublicMapSnapshot(G, ctx, pinnedHexId), terrainPlayback, reducedTerrainMotion, terrainPlayback.cueStartedAt)
    const terrainCue = mapSnapshot.terrainCue
    const pendingRollArgs = (rollingDrop && dropStartingState.current === G ? rollingDrop : null) || (botAction?.move === 'dropIn' ? botAction.args : null)
    // Fast playback of the previous bot action must never hide a human's next throw.
    const diceTrayModel = pendingRollArgs
        ? (botTurn && fastBots ? null : pendingDiceTray(G, ctx, pendingRollArgs))
        : terrainPlayback.fast ? null : resolvedDiceTray(terrainCue, !isR1)
    const activeVictory = terrainCue?.kind === 'victory' ? terrainCue : null
    const visualWinner = mapSnapshot.winnerPlayerId
    const victoryPending = isVictoryPending(terrainPlayback, winner)
    const displayPlayers = mapSnapshot.players.map(p => ({ ...G.players[p.id], cellPosition: p.cellId, energy: p.energy ?? G.players[p.id].energy, visualFallen: p.fallen }))
    const clearHexInspection = () => {
        setBoardAction(null)
        setClickedHex(null)
        setHoveredHex(null)
    }
    const hexFeedback =
        isR1 && contextualHexId == null ? getR1HexFeedback(G, ctx, inspectedHexId, r1Selection, targetHighlight, explicitMovement) : null
    const inspection = getEditionHexInspection(G, ctx, contextualHexId, classicSelection, targetHighlight)
    const inspectorInfo = sessionLocked && inspection?.info ? { ...inspection.info,
        action: 'Read only · No available action.', status: 'blocked', risk: null,
        occupantText: inspection.info.occupantText?.replace('Your surfer', 'Current surfer'),
    } : inspection?.info
    const inspectorOptions = sessionLocked ? [] : inspection?.options || []
    const inspectorBlocks = sessionLocked ? [] : inspection?.blocks || []
    const confirmHexAction = (key) => {
        if (sessionLocked || contextualHexId == null || botTurn || rollingDrop || cycloneResolving) return
        if (!isR1) {
            const command = getClassicHexCommand(G, ctx, contextualHexId, classicSelection, key)
            if (!command || typeof moves[command.move] !== 'function') return
            if (command.move === 'dropIn') startDrop(command.args[0])
            else moves[command.move](...command.args)
            setClassicSelection(null)
            clearHexInspection()
            return
        }
        const option = inspectorOptions.find((item) => item.key === key)
        if (!option) return
        if (option.kind === 'move') moves.quickManeuver(contextualHexId)
        else
            setR1Selection({
                kind: 'drop',
                diceCount: r1MaxAttackDice(G.players[ctx.currentPlayer].energy),
                targetCell: contextualHexId,
                targetPlayerId: option.playerId,
                returnTo: { kind: 'hex', boardAction },
            })
        clearHexInspection()
    }
    const backToHexInspection = (previous) => {
        setR1Selection(null)
        if (previous?.boardAction) setBoardAction(previous.boardAction)
    }
    const onR1Target = (id, playerId) => {
        if (sessionLocked || cycloneResolving) return
        const candidates = r1PlayerTargets.filter((pid) => G.players[pid].cellPosition === id)
        // Multiple legal occupants require an explicit named player choice.
        if (candidates.length > 1 && playerId === undefined) {
            setClickedHex({ id, scope: inspectionScope })
            return
        }
        if (playerId !== undefined && !candidates.includes(playerId)) return
        const chosen = playerId ?? candidates[0]
        if (!r1Targets.includes(id)) {
            setClickedHex((previous) =>
                previous?.scope === inspectionScope && previous.id === id ? null : { id, scope: inspectionScope }
            )
            return
        }
        if (r1Selection?.kind === 'drop' && r1Selection.targetPlayerId === undefined && chosen !== undefined) {
            setClickedHex(null)
            setHoveredHex(null)
            setR1Selection({ ...r1Selection, targetCell: id, targetPlayerId: chosen })
            return
        }
        setClickedHex(null)
        setHoveredHex(null)
        if (r1Selection?.kind === 'card') {
            if (chosen === undefined) moves.useCard(r1Selection.index, id)
            else moves.useCard(r1Selection.index, id, chosen)
        } else if (r1Selection?.kind === 'drop') startDrop(id, r1Selection.diceCount, chosen)
        else if (r1Selection?.kind === 'move') moves.quickManeuver(id)
        else moves.maneuver(id)
        setR1CardPreview(null)
        setR1Selection(null)
    }
    const [internalViewMode, setInternalViewMode] = useState('3d')
    const viewMode = controlledViewMode ?? internalViewMode
    const setViewMode = onViewModeChange ?? setInternalViewMode
    const [focusPlayerRequest, setFocusPlayerRequest] = useState(null)
    const [discardOpen, setDiscardOpen] = useState(false)
    const [viewError, setViewError] = useState(null)


    const skipPress = useKeyPress('s')

    const cellProps = (position) => {
        const cell = visualG.cells[position]
        const targetStyle =
            (r1Targets.includes(position) ||
                targetHighlight?.cellIds.includes(position) ||
                targetHighlight?.attackCellIds?.includes(position))
                ? { cursor: 'pointer' }
                : {}
        const blocked = targetHighlight?.blocked?.find((item) => item.id === position && item.playerId == null)
        const highlight = targetHighlight?.cellIds.includes(position)
            ? {
                  ...getTargetHighlightStyle(targetHighlight.kind),
                  kind: targetHighlight.kind,
                  preview: targetHighlight.preview,
              }
            : null
        const attackHighlight = targetHighlight?.attackCellIds?.includes(position)
            ? getTargetHighlightStyle('attack')
            : null

        if (cell.player) {
            // TODO: Implement
        }

        if (cell.obstacle) {
            const name = cell.obstacle.Name.replace(/\s+/g, '').toLowerCase()
            const img = require(`../../assets/obstacles/${name}.png`)
            return {
                status: hexStatuses[position],
                backgroundImage: img,
                style: targetStyle,
                highlight,
                attackHighlight,
                blocked: blocked ? { ...blocked, ...getTargetBlockStyle(blocked.code) } : null,
            }
        }

        return {
            status: hexStatuses[position],
            style: { fill: seaColor, ...targetStyle },
            highlight,
            attackHighlight,
            blocked: blocked ? { ...blocked, ...getTargetBlockStyle(blocked.code) } : null,
        }
    }

    const renderRiders = (cellPosition, offsets = {}) => {
        const occupants = displayPlayers.filter(p => p.cellPosition === cellPosition)
        if (occupants.length)
            return (
                <>
                    {occupants.map((p, slot) => {
                        const x = occupants.length === 1 ? 200 : slot === 0 ? 115 : 285
                        const offset = offsets[p.position]
                        const current = winner == null && String(p.position) === String(ctx.currentPlayer)
                        const block = targetHighlight?.blocked?.find((item) => item.playerId === p.position)
                        const valid = targetHighlight?.playerIds?.includes(p.position)
                        return (
                            <g key={p.position} data-surfer-id={p.position} transform={`translate(${x + (offset?.x || 0)},${170 + (offset?.y || 0)})`}>
                                <circle
                                    r={occupants.length === 1 ? 65 : 52}
                                    fill={PLAYER_BOARD_COLORS[p.position]}
                                    stroke={current ? '#ffcf53' : valid ? '#ff9882' : '#173d36'}
                                    strokeWidth={current || valid ? 12 : 5}
                                    opacity={offset?.fall != null ? 1 - .45 * offset.fall : p.visualFallen ? 0.55 : 1}
                                />
                                {offset?.rotation != null && <path
                                    d="M-48 -56 A74 74 0 0 1 65 -36" transform={`rotate(${offset.rotation})`}
                                    fill="none" stroke="#d8fff2" strokeWidth="8" strokeLinecap="round"/>}
                                <text y="18" fontSize={54} fontWeight="bold" fill="#173d36" textAnchor="middle">
                                    P{p.position + 1}
                                </text>
                                {current && (
                                    <text
                                        y="-82"
                                        fontSize={34}
                                        fontWeight="bold"
                                        fill="#fff4c5"
                                        textAnchor="middle"
                                    >
                                        NOW
                                    </text>
                                )}
                                <text
                                    y="94"
                                    fontSize={34}
                                    fontWeight="bold"
                                    fill="#fff4c5"
                                    stroke="#173d36"
                                    strokeWidth="2"
                                    textAnchor="middle"
                                >
                                    {p.energy}/{energyCap}
                                </text>
                                {block && (
                                    <g aria-label={block.reason || getTargetBlockStyle(block.code).label}>
                                        <circle
                                            cx="42"
                                            cy="-43"
                                            r="20"
                                            fill="#153640"
                                            stroke="#fff4c5"
                                            strokeWidth="4"
                                        />
                                        <path
                                            d="M30 -31 54 -55"
                                            stroke="#ffc1ae"
                                            strokeWidth="5"
                                            strokeLinecap="round"
                                        />
                                    </g>
                                )}
                                {(visualWinner === String(p.position) || p.visualFallen) && (
                                    <g aria-label={visualWinner === String(p.position) ? 'Winner' : 'Fallen'}>
                                        <rect
                                            x="-82"
                                            y="105"
                                            width="164"
                                            height="34"
                                            rx="12"
                                            fill="#153640"
                                            stroke={
                                                visualWinner === String(p.position)
                                                    ? '#ffcf53'
                                                    : block
                                                    ? getTargetBlockStyle(block.code).color
                                                    : '#b0c5ce'
                                            }
                                            strokeWidth="3"
                                        />
                                        <text
                                            y="129"
                                            fontSize="23"
                                            fontWeight="bold"
                                            fill={
                                                visualWinner === String(p.position)
                                                    ? '#ffcf53'
                                                    : block
                                                    ? getTargetBlockStyle(block.code).color
                                                    : '#fff4c5'
                                            }
                                            textAnchor="middle"
                                        >
                                            {visualWinner === String(p.position)
                                                ? 'WINNER'
                                                : block
                                                ? getTargetBlockStyle(block.code).shortLabel
                                                : 'Fallen'}
                                        </text>
                                    </g>
                                )}
                            </g>
                        )
                    })}
                </>
            )
    }

    const renderCell = (cellPosition) => {
        const cell = G.cells[cellPosition]
        if (displayPlayers.some(p => p.cellPosition === cellPosition)) return null
        if (cell.obstacle) {
            if (cell.obstacle.Name === CardStone.Name) {
                let elem = null
                Object.values(G.players).forEach((p) =>
                    p.activeCard.forEach((card) => {
                        if (card.Name === cell.obstacle.Name && card.CellPosition === cellPosition) {
                            elem = (
                                <text
                                    x="50%"
                                    y="92%"
                                    fontSize={80}
                                    style={{ fill: 'gray', fontWeight: 'bold' }}
                                    textAnchor="middle"
                                >
                                    {card.RemaningTurn}
                                </text>
                            )
                        }
                    })
                )
                return elem
            }
            return
        }

        if (G.activeCellIds && cellPosition < 49) return null
        return (
            <text
                x="50%"
                y="50%"
                fontSize={isR1 && cellPosition >= 49 ? 43 : 80}
                fontWeight={isR1 && cellPosition >= 49 ? 'bold' : undefined}
                style={{ fill: isR1 && cellPosition >= 49 ? '#fff4c5' : 'white' }}
                textAnchor="middle"
            >
                {isR1 && cellPosition >= 49 ? 'FINISH' : hexNumber(cellPosition, G.activeCellIds)}
            </text>
        )
    }

    const onHexClickedHandle = (cell, corners) => {
        if (botTurn || rollingDrop || cycloneResolving) { setHoveredHex(cell.position); return }
        if (winner != null) return
        if (G.activeCellIds && !G.activeCellIds.includes(cell.position)) return
        if (isR1 && explicitMovement && !r1Selection && r1MandatoryMovement(G) && r1Targets.includes(cell.position)) {
            clearHexInspection()
            onR1Target(cell.position)
            return
        }
        if (!isR1 || !r1Selection) {
            const rect = mapRef.current?.getBoundingClientRect()
            if (rect) {
                const point = boardPointer.current || { x: rect.width / 2, y: rect.height / 2 }
                const polygon = corners?.map((p) => ({ x: p.x - rect.left, y: p.y - rect.top }))
                setBoardAction({
                    id: cell.position,
                    placement: placeHexInspector(rect.width, rect.height, point.x, point.y, polygon),
                    scope: inspectionScope,
                })
                setClickedHex(null)
                setHoveredHex(null)
                boardPointer.current = null
                return
            }
        }
        if (isR1) {
            setBoardAction(null)
            onR1Target(cell.position)
            return
        }

    }

    const onSkipHandle = useCallback(() => {
        if (ctx.phase !== 'phaseA' && winner == null && !rollingDrop && !botTurn && !sessionLocked) { setClassicSelection(null); setBoardAction(null); moves.pass?.() }
    }, [moves, ctx.phase, winner, rollingDrop, botTurn, sessionLocked])

    const onCardClickHandle = (card, cardPos) => {
        const option = classicCardOptions(G, ctx, cardPos)
        if (sessionLocked || !option.available || winner != null || botTurn || rollingDrop) return
        clearHexInspection()
        if (option.targeted) setClassicSelection({ card, cardPos })
        else moves.useCard(cardPos, [])
    }

    const cancelClassicSelection = () => { setClassicSelection(null); clearHexInspection() }

    const skipWasPressed = useRef(false)
    useEffect(() => {
        const newPress = skipPress && !skipWasPressed.current
        skipWasPressed.current = skipPress
        if (newPress && !isR1) onSkipHandle()
    }, [skipPress, onSkipHandle, isR1])

    useEffect(() => {
        setR1Selection(null)
        setClassicSelection(null)
    }, [ctx.currentPlayer, G.turn, G.currentMove, ctx.phase])
    useEffect(() => {
        setBoardAction(null)
        boardPointer.current = null
    }, [viewMode])
    useEffect(() => {
        const resize = () => {
            setBoardAction(null)
            boardPointer.current = null
        }
        window.addEventListener('resize', resize)
        return () => window.removeEventListener('resize', resize)
    }, [])

    const eventFeedback = (['card', 'route', 'combat', 'fall', 'recover'].includes(terrainCue?.kind) || (!isR1 && terrainCue?.kind === 'energy')) &&
        <TerrainFeedback2D cue={terrainCue} activeCellIds={G.activeCellIds} viewMode={viewMode}/>
    return (
        <div className={isR1 ? 'surf-match surf-match-r1' : 'surf-match surf-match-classic'}>
            {!mapTools && !isR1 && (
                <div className="surf-map-toolbar" aria-label="Board view">
                    <button
                        type="button"
                        aria-pressed={viewMode === '2d'}
                        onClick={() => {
                            setHoveredHex(null)
                            setViewMode('2d')
                        }}
                    >
                        2D
                    </button>
                    <button
                        type="button"
                        aria-pressed={viewMode === '3d'}
                        onClick={() => {
                            setHoveredHex(null)
                            setViewError(null)
                            setViewMode('3d')
                        }}
                    >
                        3D
                    </button>
                    {viewError && <span role="alert">{viewError}</span>}
                </div>
            )}
            {!mapTools && isR1 && viewMode === '2d' && (
                <div className="surf-view-toggle-standalone">
                    <button
                        type="button"
                        aria-label="Switch to 3D view"
                        onClick={() => {
                            setHoveredHex(null)
                            setViewError(null)
                            setViewMode('3d')
                        }}
                    >
                        3D
                    </button>
                    {viewError && <span role="alert">{viewError}</span>}
                </div>
            )}
            {mapTools && viewMode === '2d' && <MapCameraControls mapTools={mapTools} viewToggle={
                <button type="button" aria-label="Switch to 3D view" onClick={() => {
                    setHoveredHex(null); setViewError(null); setViewMode('3d')
                }}>3D</button>}/>}
            {mapTools && viewError && <span className="sk-map-error" role="alert">{viewError}</span>}
            <div
                ref={mapRef}
                className={'surf-map surf-map-' + viewMode}
                onPointerDownCapture={(event) => {
                    if (event.target.closest('.r1-board-action')) return
                    const rect = event.currentTarget.getBoundingClientRect()
                    boardPointer.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
                    setBoardAction(null)
                }}
                onPointerCancel={() => {
                    boardPointer.current = null
                }}
                onWheelCapture={(event) => {
                    if (!event.target.closest('.r1-board-action')) setBoardAction(null)
                }}
            >
                {activeVictory && viewMode === '3d' && activeVictory.reason === 'beach' && !reducedTerrainMotion ? null : viewMode === '3d' ? (
                    <Board3D
                        mapTools={mapTools}
                        viewToggle={
                            (isR1 || mapTools) ? (
                                <button
                                    type="button"
                                    className="surf-view-toggle"
                                    aria-label="Switch to 2D view"
                                    onClick={() => {
                                        setHoveredHex(null)
                                        setViewMode('2d')
                                    }}
                                >
                                    2D
                                </button>
                            ) : null
                        }
                        focusPlayerRequest={focusPlayerRequest}
                        snapshot={
                            isR1
                                ? {
                                      ...mapSnapshot,
                                      inspectedPlayerCellId: contextualHexId,
                                      maneuverDestinations: r1Targets,
                                      targetHighlight,
                                      hexStatuses,
                                      cardPiles: {
                                          deck: G.deck.length,
                                          discard: G.discardedCards.length,
                                          topDiscard: G.discardedCards[G.discardedCards.length - 1]?.Name || null,
                                          event: mapSnapshot.cardVisualEvent || null,
                                      },
                                  }
                                : { ...mapSnapshot, inspectedPlayerCellId: contextualHexId, targetHighlight }
                        }
                        onDiscardSelect={isR1 ? () => setDiscardOpen((value) => !value) : undefined}
                        onCellHover={isR1 ? setHoveredHex : undefined}
                        onCellSelect={(cellId, corners) => {
                            onHexClickedHandle({ position: cellId }, corners)
                        }}
                        onUnavailable={(message) => {
                            setHoveredHex(null)
                            setViewError(message)
                            setViewMode('2d')
                        }}
                    />
                ) : (
                    <HexGrid
                        activeCellIds={G.activeCellIds}
                        cellProps={cellProps}
                        renderCell={renderCell}
                        overlay={<AnimatedRiders2D players={displayPlayers} motions={mapSnapshot.motions} lifecycleMotions={mapSnapshot.lifecycleMotions} activeCellIds={G.activeCellIds}
                            renderRiders={renderRiders}/>}
                        onHexHover={isR1 ? setHoveredHex : undefined}
                        inspectedCellId={isR1 ? inspectedHexId : null}
                        hoveredCellId={isR1 ? hoveredHex : null}
                        selectedCellId={pinnedHexId}
                        onHexClick={(cell, corners) => {
                            onHexClickedHandle(cell, corners)
                        }}
                    />
                )}
                {activeVictory && <MatchVictory key={activeVictory.key} cue={activeVictory} startedAt={terrainPlayback.cueStartedAt}
                    reduced={reducedTerrainMotion} viewMode={viewMode} onViewModeChange={setViewMode} onSkip={terrainPlayback.skipVictory}/>}
                {!activeVictory && !cycloneResolving && inspectorInfo && (
                    <HexInspector
                        key={inspectionScope + ':' + contextualHexId}
                        info={inspectorInfo}
                        options={inspectorOptions}
                        blocks={inspectorBlocks}
                        placement={boardAction.placement}
                        onConfirm={confirmHexAction}
                        onClose={clearHexInspection}
                    />
                )}
            </div>
            {isR1 ? (
                <R1Controls
                    G={G}
                    ctx={ctx}
                    moves={moves}
                    viewSettings={{ mode: viewMode, onChange: setViewMode }}
                    botTurn={botTurn}
                    actionsLocked={cycloneResolving || sessionLocked}
                    controllers={controllers}
                    mobileEventFeedback={eventFeedback} viewerPlayerId={viewerPlayerId}
                    selection={r1Selection}
                    setSelection={setR1Selection}
                    onTarget={onR1Target}
                    tabletopResults
                    combatAnimating={!!diceTrayModel && !diceTrayModel.rolling}
                    rollingDrop={Boolean(pendingRollArgs)}
                    lastDropOrigin={lastDropOrigin}
                    onRepeatDrop={startDrop}
                    onBackAttack={backToHexInspection}
                    onFocusPlayer={(id) => {
                        clearHexInspection()
                        setFocusPlayerRequest({ playerId: id })
                        setViewMode('3d')
                    }}
                    victoryPending={victoryPending}
                    terrainNotice={terrainCue?.kind === 'energy' ? terrainCue : null}
                    worldPiles={viewMode === '3d'}
                    discardOpen={discardOpen}
                    onDiscardOpenChange={setDiscardOpen}
                    targetHighlight={targetHighlight}
                    onPreviewCard={previewCard}
                    hexFeedback={hexFeedback}
                    pinnedHex={pinnedHexId != null}
                    onClearHex={clearHexInspection}
                />
            ) : (
                <ClassicControls G={G} ctx={ctx} moves={moves} viewSettings={{ mode: viewMode, onChange: setViewMode }} selection={botTurn ? null : classicSelection} targetHighlight={targetHighlight}
                    botTurn={botTurn} controllers={controllers} mobileEventFeedback={eventFeedback} viewerPlayerId={viewerPlayerId} victoryPending={victoryPending} tabletopResults rollingDrop={Boolean(pendingRollArgs)}
                    onCancel={cancelClassicSelection} onCard={onCardClickHandle} onPass={onSkipHandle}
                    onFocusPlayer={id => { clearHexInspection(); setFocusPlayerRequest({ playerId: id }); setViewMode('3d') }} />
            )}
            <DiceTray model={diceTrayModel} reduced={reducedTerrainMotion} cueKey={terrainCue?.key}
                continuityKey={sessionLocked || (botTurn && fastBots) ? null : G}/>
        </div>
    )
}

export default Board
