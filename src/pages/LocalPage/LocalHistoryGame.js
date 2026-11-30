import { hexNumber } from '../../map/layout/hexNumber'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { controllerFor, isBot } from '../../game/bots/controllers'
import useLocalBots from './useLocalBots'
import { localMatchHead } from './localMatchStorage'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import { BotHudContext } from '../../components/Board/BotHud'
import Chevron from '../../components/Icons/Chevron'
import { collectR1CycloneRoutes, isR1CycloneResolving } from '../../game/terrainPresentation'
import { useTerrainPlayback } from '../../game/useTerrainPlayback'
import { Client } from 'boardgame.io/client'
import { normalizeHistoryArgs, isClassicState, editionWinner } from '../../game/editionPresentation'
import { SurfKingR1 } from '../../game/r1/SurfKingR1'
import Board from '../../components/Board/Board'
import MatchVictory from '../../components/Board/MatchVictory'
import { localVictoryResult } from '../../game/victoryPresentation'
import DraftBoard from './DraftBoard'
import PlayerIcon from '../../components/Board/PlayerIcon'
import R1Card from '../../components/Board/R1Card'
import { FeedbackIcon, HexBadge, EffectChip } from '../../components/Board/r1FeedbackVisuals'
import { resolveCardArt, cardTone, terrainArt } from '../../components/Board/r1CardArt'
import './LocalHistoryGame.css'

// RESET restores the complete local boardgame.io state, including its random plugin.
export const restoreState = (client, state) => client.store.dispatch({ type: 'RESET', state, clientOnly: true })

// Compare adjacent snapshots, never the last event alone: event metadata persists
// across turns and is restored with each history branch.
function terrainDetails(state, previous, player, move, args, cardName) {
    if (!previous?.G || !state.G || player == null) return []
    if (isClassicState(previous.G, previous.ctx)) {
        if (!['maneuver', 'dropIn', 'useCard'].includes(move)) return []
        const effects = []
        for (const event of state.G.classicTerrainEvents || []) {
            if (event.id <= (previous.G.classicTerrainSequence || 0)) continue
            const subject = event.playerId !== Number(player) ? { playerId: event.playerId } : {}
            if (event.source === 'Cyclone') effects.push({ kind: 'terrain', name: event.source, from: event.via, to: event.to, ...subject })
            else {
                effects.push({ kind: 'terrain', name: event.source, id: event.to,
                    delta: event.direction === 'gain' ? event.amount : -event.amount,
                    ...(event.amount === 0 && event.direction === 'loss' ? { zeroLoss: true } : {}), ...subject })
                if (event.fallen) effects.push({ kind: 'fall', text: 'Fell off the board', ...subject })
            }
        }
        return effects
    }
    const entered = ['quickManeuver', 'maneuver'].includes(move) ||
        (move === 'resolveSwap' && args[0] === true) || (move === 'useCard' && cardName === 'Change')
    if (!entered) return []
    const before = previous.G.players?.[player], after = state.G.players?.[player]
    if (!before || !after) return []
    const validHex = id => hexNumber(id, state.G.activeCellIds ?? previous.G.activeCellIds) != null
    const fresh = key => {
        const event = state.G[key]
        return event && Number.isInteger(event.id) && event.id > (previous.G[key]?.id ?? 0) &&
            String(event.playerId) === String(player) ? event : null
    }
    const effects = []
    for (const route of collectR1CycloneRoutes(previous.G, state.G)) {
        if (String(route.playerId) === String(player)) effects.push({ kind: 'terrain', name: 'Cyclone', from: route.via, to: route.to })
    }
    const energy = fresh('terrainEnergyEvent')
    if (energy && ['Shark', 'Stone', 'Storm', 'Island'].includes(energy.source) &&
        Number.isFinite(energy.amount) && energy.amount >= 0 && validHex(after.cellPosition)) {
        effects.push({ kind: 'terrain', name: energy.source, id: after.cellPosition,
            delta: energy.direction === 'gain' ? energy.amount : -energy.amount })
        if (before.energy > 0 && after.energy === 0) effects.push({ kind: 'fall', text: 'Fell off the board' })
    }
    return effects
}

export function describeAction(state, previous) {
    const entry = (state.deltalog || []).find((item) => item.action?.type === 'MAKE_MOVE')
    const payload = entry?.action?.payload
    const move = payload?.type
    const player = payload?.playerID ?? (move ? previous?.ctx?.currentPlayer : null)
    const args = normalizeHistoryArgs(move, payload?.args || [], previous)
    const names = {
        quickManeuver: 'Move',
        maneuver: 'Move',
        dropIn: 'Drop In',
        useCard: 'Play card',
        recover: 'Recover',
        pass: 'Pass',
        resolveSwap: 'Position choice',
        chooseStart: 'Choose start',
    }
    const playerId = id => id != null && id !== '' && Number.isInteger(Number(id)) && Number(id) >= 0 && Number(id) < 7 ? Number(id) : null
    const targetDetail = id => ({ kind: 'player', playerId: playerId(id) })
    const hexDetail = (id, landed = false) => ({ kind: 'hex', id, landed })
    const activeCellIds = state.G?.activeCellIds ?? previous?.G?.activeCellIds
    const hexLabel = id => hexNumber(id, activeCellIds) != null
    let label = names[move] || (move ? move.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()) : 'Game update')
    const details = []
    let cardName = null
    if (move === 'useCard') {
        // Read the original hand index before consumption; the next hand may include a draw.
        const card = previous?.G?.players?.[player]?.cards?.[args[0]]
        const event = state.G?.cardVisualEvent
        const freshEvent = event && event.id != null && previous?.G &&
            event.id !== previous.G.cardVisualEvent?.id && String(event.playerId) === String(player) &&
            (!card || card.Name === event.name) ? event : null
        const name = card?.Name || freshEvent?.name
        if (name) { cardName = name; label += ': ' + name }
        const target = freshEvent?.targetId ?? args[2]
        const destination = freshEvent?.to ?? args[1]
        if (playerId(target) !== null) details.push(targetDetail(target))
        if (hexLabel(destination)) details.push(hexDetail(destination))
    } else if (move === 'chooseStart') {
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        if (previous?.G?.draft && !state.G?.draft) {
            const first = state.G.order[0]
            details.push({ kind: 'result', text: 'Final position assigned to P' + (first + 1) })
            details.push(hexDetail(state.G.players[first].cellPosition))
        }
    } else if (['quickManeuver', 'maneuver'].includes(move)) {
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        const landing = state.G?.players?.[player]?.cellPosition
        if (hexLabel(landing) && landing !== args[0]) details.push(hexDetail(landing, true))
    } else if (move === 'dropIn') {
        const classic = isClassicState(previous?.G, previous?.ctx)
        const combat = state.G?.combatVisualEvent
        const freshCombat = combat && combat.id > (previous?.G?.combatVisualEvent?.id ?? 0) &&
            String(combat.attackerId) === String(player) ? combat : null
        const result = freshCombat || state.G?.dropResult
        const target = result?.defenderId ?? args[2]
        if (playerId(target) !== null) details.push(targetDetail(target))
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        if (classic && !freshCombat) {
            const before = previous.G.players[player], after = state.G.players[player]
            const opponentBefore = previous.G.players[target], opponentAfter = state.G.players[target]
            const ownLoss = before?.energy - after?.energy, targetLoss = opponentBefore?.energy - opponentAfter?.energy
            if (ownLoss > 0) details.push({ kind: 'energy', delta: -ownLoss, subject: 'own' })
            if (targetLoss > 0) details.push({ kind: 'energy', delta: -targetLoss, subject: 'target' })
        } else if (result && String(result.attackerId) === String(player)) {
            if (result.attackerLoss === 0 && result.defenderLoss === 0) details.push({ kind: 'result', text: 'Tie' })
            else {
                if (result.attackerLoss > 0) details.push({ kind: 'energy', delta: -result.attackerLoss, subject: 'own' })
                if (result.defenderLoss > 0) details.push({ kind: 'energy', delta: -result.defenderLoss, subject: 'target' })
            }
        }
    } else if (move === 'resolveSwap') {
        if (args[0] === true) {
            label = 'Swap positions'
            const target = previous?.G?.pendingSwap?.targetPlayerId
            if (playerId(target) !== null) details.push(targetDetail(target))
        } else if (args[0] === false) label = 'Stay'
    } else if (move === 'recover') {
        details.push({ kind: 'energy', delta: 1 })
    }
    const effects = terrainDetails(state, previous, player, move, args, cardName)
    if (effects.length) {
        const route = effects.find(effect => effect.name === 'Cyclone')
        if (['quickManeuver', 'maneuver'].includes(move)) {
            const from = previous.G.players[player].cellPosition
            if (hexLabel(from)) details.unshift({ kind: 'hex', id: from, landed: false, origin: true })
        }
        // A real redirect row supplies the landing, so do not repeat the landing badge.
        if (route) {
            const i = details.findIndex(detail => detail.kind === 'hex' && detail.landed)
            if (i >= 0) details.splice(i, 1)
        }
        details.push(...effects)
    }
    return { playerId: playerId(player), move, cardName, label, details }
}

function energyText(detail) {
    return (detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta) + (detail.subject ? ' ' + detail.subject : '') + ' energy'
}

function formatAction(action, activeCellIds) {
    const playerLabel = id => id == null ? '' : 'P' + (id + 1)
    const details = action.details.map(detail => {
        if (detail.kind === 'player') return playerLabel(detail.playerId)
        if (detail.kind === 'hex') return (detail.landed ? 'Landed ' : '') + 'Hex ' + hexNumber(detail.id, activeCellIds)
        if (detail.kind === 'energy') return energyText(detail)
        if (detail.kind === 'terrain') {
            const hex = id => 'Hex ' + hexNumber(id, activeCellIds)
            const subject = detail.playerId == null ? '' : 'P' + (detail.playerId + 1) + ' · '
            if (detail.name === 'Cyclone') return subject + 'Cyclone: redirected ' + hex(detail.from) + ' → ' + hex(detail.to)
            return subject + detail.name + ' · ' + hex(detail.id) + ' · ' + (detail.zeroLoss ? 'No additional energy loss' : detail.delta === 0 ? 'Energy full' : energyText(detail))
        }
        return (detail.playerId == null ? '' : 'P' + (detail.playerId + 1) + ' · ') + detail.text
    })
    return [playerLabel(action.playerId), action.label, ...details].filter(Boolean).join(' · ')
}

export function describe(state, previous) {
    return formatAction(describeAction(state, previous), state.G?.activeCellIds ?? previous?.G?.activeCellIds)
}

const moveVisual = {
    chooseStart: { icon: 'target', tone: 'move' },
    quickManeuver: { icon: 'move', tone: 'move' },
    maneuver: { icon: 'move', tone: 'move' },
    dropIn: { icon: 'dice', tone: 'attack' },
    useCard: { icon: 'cards', tone: 'card' },
    recover: { icon: 'energy', tone: 'recovery' },
    resolveSwap: { icon: 'move', tone: 'jump' },
    pass: { icon: 'clock', tone: 'neutral' },
}

function HistoryDetail({ detail, activeCellIds }) {
    if (detail.kind === 'player') return (
        <span className="r1-history-detail"><FeedbackIcon kind="target" />
            <PlayerIcon playerId={detail.playerId} variant="r1-history-target" />
        </span>
    )
    if (detail.kind === 'hex') return (
        <span className="r1-history-detail">
            {detail.landed && <FeedbackIcon kind="move" />}
            <HexBadge id={detail.id} activeCellIds={activeCellIds} />
            {detail.origin && <FeedbackIcon kind="move" />}
        </span>
    )
    if (detail.kind === 'energy') return (
        <EffectChip kind="energy" tone={detail.delta < 0 ? 'bad' : 'good'}>
            {(detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta)}{detail.subject ? ' ' + detail.subject : ''}
        </EffectChip>
    )
    if (detail.kind === 'fall') return <span className="r1-history-fall"><FeedbackIcon kind="wave" />{detail.playerId != null && <PlayerIcon playerId={detail.playerId}/>} {detail.text}</span>
    if (detail.kind === 'terrain') return (
        <span className="r1-history-terrain" data-terrain={detail.name}>
            <img src={terrainArt[detail.name]} alt="" draggable={false} />
            <span className="r1-history-terrain-copy">
                <strong>{detail.playerId != null && <PlayerIcon playerId={detail.playerId}/>} {detail.name}{detail.name === 'Cyclone' ? ' · Redirected' : ''}</strong>
                <span className="r1-history-terrain-route">
                    {detail.name === 'Cyclone' ? <><HexBadge id={detail.from} activeCellIds={activeCellIds}/><FeedbackIcon kind="swirl"/><FeedbackIcon kind="move"/><HexBadge id={detail.to} activeCellIds={activeCellIds}/></> :
                        <><HexBadge id={detail.id} activeCellIds={activeCellIds}/><EffectChip kind="energy" tone={detail.delta < 0 || detail.zeroLoss ? 'bad' : 'good'}>{detail.zeroLoss ? 'No extra loss' : detail.delta === 0 ? 'Energy full' : (detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta)}</EffectChip></>}
                </span>
            </span>
        </span>
    )
    return <EffectChip kind="balanced">{detail.text}</EffectChip>
}

// The shared visual primitives keep history consistent with the game HUD.
export function HistoryAction({ action, round, activeCellIds }) {
    const visual = moveVisual[action.move] || { icon: 'flag', tone: 'neutral' }
    const tone = cardTone[action.cardName] || visual.tone
    const hasArtwork = Boolean(resolveCardArt(action.cardName))
    const effects = action.details.filter(detail => ['terrain', 'fall'].includes(detail.kind))
    const details = action.details.filter(detail => !['terrain', 'fall'].includes(detail.kind))
    return (
        <span className="r1-history-entry" data-tone={tone} aria-hidden="true">
            <span className="r1-history-identity">
                {action.playerId !== null
                    ? <PlayerIcon playerId={action.playerId} variant="r1-history-actor" />
                    : <span className="r1-history-system-icon"><FeedbackIcon kind="flag" /></span>}
            </span>
            <span className="r1-history-entry-copy">
                <span className="r1-history-round">{round === 0 ? 'Setup' : 'Round ' + round}</span>
                <strong className="r1-history-action-text">
                    <FeedbackIcon kind={visual.icon} />
                    {action.cardName || action.label}
                </strong>
                {details.length > 0 && <span className="r1-history-details">
                    {details.map((detail, i) => <HistoryDetail key={i} detail={detail} activeCellIds={activeCellIds} />)}
                </span>}
            </span>
            {hasArtwork && <R1Card name={action.cardName} variant="thumbnail" className="r1-history-card-art" />}
            {effects.length > 0 && <span className="r1-history-terrain-list">
                {effects.map((detail, i) => <HistoryDetail key={i} detail={detail} activeCellIds={activeCellIds} />)}
            </span>}
        </span>
    )
}

export default function LocalHistoryGame({ numPlayers, gameDefinition = SurfKingR1, controllers, initialViewMode = '3d', initialRecord, onPersist, onPlayAgain, onLeave }) {
    // Hydrate the client before any render, subscription or bot timer can see it.
    const client = useMemo(() => {
        const local = Client({ game: gameDefinition, numPlayers, debug: false })
        if (initialRecord) restoreState(local, localMatchHead(initialRecord).state)
        return local
    }, [gameDefinition, numPlayers, initialRecord])
    const initial = useMemo(() => client.store.getState(), [client])
    const [game, setGame] = useState(() => client.getState())
    const [nodes, setNodes] = useState(() => initialRecord?.nodes || [{ id: 0, parent: null, state: initial, action: { playerId: null, move: null, cardName: null, label: initial.G.draft ? 'Draft started' : 'Match started', details: [] } }])
    const [branches, setBranches] = useState(() => initialRecord?.branches || [{ id: 0, name: 'Original', head: 0 }])
    const [activeBranch, setActiveBranch] = useState(initialRecord?.activeBranch ?? 0)
    const [viewBranch, setViewBranch] = useState(initialRecord?.activeBranch ?? 0)
    const [preview, setPreview] = useState(null)
    // Preserve the chosen renderer when switching between live and historical snapshots.
    const [viewMode, setViewMode] = useState(initialViewMode)
    const [open, setOpen] = useState(false)
    const [mapOpen, setMapOpen] = useState(false)
    const [mapHost, setMapHost] = useState(null)
    const matchRoot = useRef(null)
    const [fastBots, setFastBots] = useState(false)
    const [botsPaused, setBotsPaused] = useState(false)
    const cursor = useRef(null)
    if (!cursor.current) cursor.current = {
        node: initialRecord ? localMatchHead(initialRecord).id : 0,
        branch: activeBranch,
        nextNode: nodes.reduce((max, item) => Math.max(max, item.id + 1), 0),
        nextBranch: branches.reduce((max, item) => Math.max(max, item.id + 1), 0),
        nodes, branches, viewMode, initialSaved: Boolean(initialRecord),
        restoring: false,
        stateID: initial._stateID,
        state: initial,
    }
    const persist = useCallback(() => {
        const current = cursor.current
        onPersist?.({ nodes: current.nodes, branches: current.branches, activeBranch: current.branch, viewMode: current.viewMode })
    }, [onPersist])
    const changeViewMode = mode => {
        if (mode === cursor.current.viewMode) return
        cursor.current.viewMode = mode
        setViewMode(mode)
        persist()
    }
    const selected = nodes.find(item => item.id === preview)
    const lastAction = nodes.find(item => item.id === cursor.current.node)?.action
    const fastTerrain = fastBots && lastAction?.playerId != null && isBot(controllerFor(controllers, lastAction.playerId))
    const terrainPlayback = useTerrainPlayback(selected?.state.G ?? game?.G, fastTerrain,
        activeBranch + ':' + (selected?.id ?? 'live'))
    const { error: botError, pending: botAction } = useLocalBots(client, game, controllers,
        preview !== null || botsPaused, fastBots, terrainPlayback.queue.length > 0)
    const noMoves = useMemo(() => Object.fromEntries(Object.keys(client.moves).map((key) => [key, () => {}])), [client])

    useEffect(() => {
        const unsubscribe = client.subscribe(() => {
            const state = client.store.getState()
            setGame(client.getState())
            const current = cursor.current
            if (current.restoring || state._stateID === current.stateID) return
            const previous = current.state
            current.stateID = state._stateID
            current.state = state
            const id = current.nextNode++
            const parent = current.node
            current.node = id
            const action = describeAction(state, previous)
            const round = previous?.G?.draft ? 0 : previous?.G?.turn ?? state.G.turn
            // Commit history and the live cursor together, synchronously with
            // the accepted engine update, not in a delayed React effect.
            current.nodes = [...current.nodes, { id, parent, state, action, round }]
            current.branches = current.branches.map(branch => branch.id === current.branch ? { ...branch, head: id } : branch)
            setNodes(current.nodes)
            setBranches(current.branches)
            persist()
        })
        if (!cursor.current.initialSaved) {
            cursor.current.initialSaved = true
            persist()
        }
        client.start()
        return () => {
            unsubscribe()
            client.stop()
        }
    }, [client, persist])

    const resume = (node) => {
        const current = cursor.current
        const id = current.nextBranch++
        current.restoring = true
        current.node = node.id
        current.branch = id
        current.stateID = node.state._stateID
        current.state = node.state
        restoreState(client, node.state)
        current.restoring = false
        current.branches = [...current.branches, { id, name: 'Branch ' + id, head: node.id }]
        setBranches(current.branches)
        persist()
        setActiveBranch(id)
        setViewBranch(id)
        setPreview(null)
        setGame(client.getState())
    }
    const selectedBranch = branches.find((branch) => branch.id === viewBranch) || branches[0]
    const path = []
    let node = nodes.find((item) => item.id === selectedBranch.head)
    while (node) {
        path.unshift(node)
        const parentId = node.parent
        node = nodes.find((item) => item.id === parentId)
    }
    const boardState = selected ? { ...game, ...selected.state } : game
    useEffect(() => {
        const root = matchRoot.current
        if (!root) return
        const dock = root.querySelector('.r1-hud-dock, .sk-classic-controls')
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
    }, [boardState?.G.draft, selected, viewMode, mapHost, boardState?.G.winner])
    if (!boardState) return null
    const viewerPlayerId = resolveLocalViewerSeat(game.G, game.ctx, controllers)
    const mapTools = { host: mapHost, expanded: mapOpen, onExpandedChange: value => {
        setMapOpen(value)
        if (value) { setOpen(false); setPreview(null) }
    }}
    const level = controllerFor(controllers, boardState.ctx.currentPlayer)
    const botTurn = isBot(level)
    const hasBots = controllers?.some(isBot)
    const expected = client.store.getState()
    const humanMoves = !hasBots ? client.moves : Object.fromEntries(Object.entries(client.moves).map(([key, move]) => [key, (...args) => {
        if (client.store.getState() === expected && !isBot(controllerFor(controllers, expected.ctx.currentPlayer))) move(...args)
    }]))
    const boardMoves = selected || botTurn || isR1CycloneResolving(terrainPlayback) ? noMoves : humanMoves
    const botHud = hasBots ? {
        paused: botsPaused, fast: fastBots,
        togglePaused: () => setBotsPaused(value => !value),
        toggleFast: () => setFastBots(value => !value),
        activePlayerId: botTurn && !boardState.ctx.gameover && editionWinner(boardState.G) == null ? Number(boardState.ctx.currentPlayer) : null,
        status: selected || botsPaused ? 'Paused' : botError ? 'Action failed' : botAction?.move === 'dropIn' ? 'Drop In' : !fastBots && terrainPlayback.queue.length ? 'Animating' : 'Thinking...',
    } : null
    const victory = onPlayAgain && onLeave && localVictoryResult(boardState.G, terrainPlayback, editionWinner, !!selected)
    if (victory) return <main className="sk-local-match-result">
        <MatchVictory key={victory.cue.key} cue={victory.cue} startedAt={victory.startedAt} settled={victory.settled}
            forceStatic={terrainPlayback.fast} reduced={terrainPlayback.reducedMotion} viewMode={viewMode}
            onSkip={terrainPlayback.skipVictory} onPlayAgain={() => onPlayAgain(viewMode)} onLeave={onLeave}/>
    </main>
    return (
        <BotHudContext.Provider value={botHud}>
        <div ref={matchRoot} className="bgio-client r1-local-history-game" data-edition={boardState.G.ruleset === 'R1' ? 'r1' : 'classic'}>
            <div className={selected ? 'r1-history-preview-board' : undefined}>
                {boardState.G.draft ? <DraftBoard G={boardState.G} moves={boardMoves} readOnly={!!selected || botTurn} preview={!!selected} controllers={controllers} /> :
                    <Board key={selected ? 'preview' : 'live'} {...boardState} moves={boardMoves} botTurn={botTurn} controllers={controllers} botAction={selected ? null : botAction}
                        terrainPlayback={terrainPlayback} viewMode={viewMode} onViewModeChange={changeViewMode} viewerPlayerId={viewerPlayerId} mapTools={mapTools} fastBots={fastBots} />}
            </div>
            <aside className="r1-history" aria-label="Match history">
                {open && (
                    <section className="r1-history-panel">
                        <header>
                            <strong>Match history</strong>
                            <button
                                type="button"
                                aria-label="Minimize history"
                                onClick={() => {
                                    setOpen(false)
                                    setPreview(null)
                                }}
                            >
                                <Chevron direction="down"/>
                            </button>
                        </header>
                        <label>
                            Timeline{' '}
                            <select
                                value={viewBranch}
                                onChange={(event) => {
                                    setViewBranch(Number(event.target.value))
                                    setPreview(null)
                                }}
                            >
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name}
                                        {branch.id === activeBranch ? ' · playing' : ''}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <ol>
                            {path
                                .slice()
                                .reverse()
                                .map((item) => (
                                    <li key={item.id}>
                                        <button
                                            type="button"
                                            aria-pressed={preview === item.id}
                                            aria-label={(item.round === 0 || item.state.G.draft ? 'Setup' : 'Round ' + (item.round ?? item.state.G.turn ?? 1)) + ' · ' + formatAction(item.action, item.state.G.activeCellIds)}
                                            onClick={() => setPreview(item.id)}
                                        >
                                            <HistoryAction action={item.action} activeCellIds={item.state.G.activeCellIds} round={item.round ?? (item.state.G.draft ? 0 : item.state.G.turn ?? 1)} />
                                        </button>
                                    </li>
                                ))}
                        </ol>
                        {selected && (
                            <div className="r1-history-actions">
                                <span>Previewing a past state</span>
                                <button type="button" onClick={() => setPreview(null)}>
                                    Back to game
                                </button>
                                <button type="button" onClick={() => resume(selected)}>
                                    Play from here
                                </button>
                            </div>
                        )}
                        <small>Timelines are kept for this local session.</small>
                        {onLeave && <button type="button" className="sk-local-leave" onClick={onLeave}>Leave room</button>}
                    </section>
                )}
                <button
                    type="button"
                    className="r1-history-toggle"
                    aria-label="History" title="History"
                    aria-expanded={open}
                    onClick={() => {
                        setOpen(!open)
                        if (open) setPreview(null)
                        else setMapOpen(false)
                    }}
                >
                    <FeedbackIcon kind="clock"/> <span className="sk-history-label">History</span> <Chevron direction={open ? 'down' : 'up'}/>
                </button>
                <div className="sk-map-tool-host" ref={setMapHost}/>
            </aside>
        </div>
        </BotHudContext.Provider>
    )
}
