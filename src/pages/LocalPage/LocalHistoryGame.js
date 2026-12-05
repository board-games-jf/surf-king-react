import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { controllerFor, isBot } from '../../game/bots/controllers'
import useLocalBots from './useLocalBots'
import { localMatchHead } from './localMatchStorage'
import { createLocalSession } from './createLocalSession'
import { BotHudContext } from '../../components/Board/BotHud'
import Chevron from '../../components/Icons/Chevron'
import { isR1CycloneResolving } from '../../game/terrainPresentation'
import { useTerrainPlayback } from '../../game/useTerrainPlayback'
import { editionWinner } from '../../game/editionPresentation'
import { SurfKingR1 } from '../../game/r1/SurfKingR1'
import SessionBoard from '../../components/MatchSession/SessionBoard'
import { MatchLeaveContext } from '../../components/Board/MatchUtilities'
import { useSurfboardHud } from '../../components/Board/PlayerControlDock'
import MatchVictory from '../../components/Board/MatchVictory'
import { useVictoryInspection } from '../../components/Board/useVictoryInspection'
import { localVictoryResult } from '../../game/victoryPresentation'
import { FeedbackIcon } from '../../components/Board/r1FeedbackVisuals'
import { describeAction, formatAction } from '../../game/historyPresentation'
import { HistoryAction } from '../../components/MatchSession/HistoryAction'
import './LocalHistoryGame.css'

export { describe, describeAction } from '../../game/historyPresentation'
export { HistoryAction } from '../../components/MatchSession/HistoryAction'

export { restoreState } from './createLocalSession'

export default function LocalHistoryGame({ numPlayers, gameDefinition = SurfKingR1, controllers, initialViewMode = '3d', initialRecord, onPersist, onPlayAgain, onLeave }) {
    const currentHud = useSurfboardHud()
    // Hydrate the client before any render, subscription or bot timer can see it.
    const session = useMemo(() => createLocalSession({ gameDefinition, numPlayers, initialRecord }), [gameDefinition, numPlayers, initialRecord])
    const initial = useMemo(() => session.getSnapshot(), [session])
    const [game, setGame] = useState(() => session.getPresentation())
    const [nodes, setNodes] = useState(() => initialRecord?.nodes || [{ id: 0, parent: null, state: initial, action: { playerId: null, move: null, cardName: null, label: initial.G.draft ? 'Draft started' : 'Match started', details: [] } }])
    const [branches, setBranches] = useState(() => initialRecord?.branches || [{ id: 0, name: 'Original', head: 0 }])
    const [activeBranch, setActiveBranch] = useState(initialRecord?.activeBranch ?? 0)
    const [viewBranch, setViewBranch] = useState(initialRecord?.activeBranch ?? 0)
    const [preview, setPreview] = useState(null)
    // Preserve the chosen renderer when switching between live and historical snapshots.
    const [viewMode, setViewMode] = useState(initialViewMode)
    const victoryInspection = useVictoryInspection()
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
    const { error: botError, pending: botAction } = useLocalBots(session, game, controllers,
        preview !== null || botsPaused, fastBots, terrainPlayback.queue.length > 0)
    useEffect(() => {
        const unsubscribe = session.subscribe(() => {
            const state = session.getSnapshot()
            setGame(session.getPresentation())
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
        session.start()
        return () => {
            unsubscribe()
            session.stop()
        }
    }, [session, persist])

    const resume = (node) => {
        const current = cursor.current
        const id = current.nextBranch++
        current.restoring = true
        current.node = node.id
        current.branch = id
        current.stateID = node.state._stateID
        current.state = node.state
        session.restore(node.state)
        current.restoring = false
        current.branches = [...current.branches, { id, name: 'Branch ' + id, head: node.id }]
        setBranches(current.branches)
        persist()
        setActiveBranch(id)
        setViewBranch(id)
        setPreview(null)
        setGame(session.getPresentation())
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
    const mapTools = { host: mapHost, expanded: mapOpen, onExpandedChange: value => {
        setMapOpen(value)
        if (value) { setOpen(false); setPreview(null) }
    }}
    const level = controllerFor(controllers, boardState.ctx.currentPlayer)
    const botTurn = isBot(level)
    const hasBots = controllers?.some(isBot)
    const expected = session.getSnapshot()
    const boardLocked = !!selected || botTurn || editionWinner(boardState.G) != null || Boolean(boardState.ctx.gameover) || isR1CycloneResolving(terrainPlayback)
    const botHud = hasBots ? {
        paused: botsPaused, fast: fastBots,
        togglePaused: () => setBotsPaused(value => !value),
        toggleFast: () => setFastBots(value => !value),
        activePlayerId: botTurn && !boardState.ctx.gameover && editionWinner(boardState.G) == null ? Number(boardState.ctx.currentPlayer) : null,
        status: selected || botsPaused ? 'Paused' : botError ? 'Action failed' : botAction?.move === 'dropIn' ? 'Drop In' : !fastBots && terrainPlayback.queue.length ? 'Animating' : 'Thinking...',
    } : null
    const victory = onPlayAgain && onLeave && localVictoryResult(boardState.G, terrainPlayback, editionWinner, !!selected)
    const resultKey = victory ? activeBranch + ':' + victory.cue.key : null
    if (victory && !victoryInspection.isInspecting(resultKey)) return <main className="sk-local-match-result sk-match-result-screen">
        <MatchVictory key={victory.cue.key} cue={victory.cue} startedAt={victory.startedAt} settled={victory.settled}
            forceStatic={terrainPlayback.fast} reduced={terrainPlayback.reducedMotion} viewMode={viewMode}
            onSkip={terrainPlayback.skipVictory} onPlayAgain={() => onPlayAgain(viewMode)} onLeave={onLeave}
            onBackToBoard={() => { terrainPlayback.skipVictory(); victoryInspection.inspect(resultKey) }}
            claimFireworks={() => victoryInspection.claimFireworks(resultKey)}/>
    </main>
    return (
        <BotHudContext.Provider value={botHud}>
        <div ref={matchRoot} className="bgio-client r1-local-history-game" data-edition={boardState.G.ruleset === 'R1' ? 'r1' : 'classic'}>
            <div className={selected ? 'r1-history-preview-board' : undefined}>
                <MatchLeaveContext.Provider value={currentHud && !selected && !boardState.G.draft ? onLeave : null}>
                <SessionBoard session={session} state={boardState} expected={expected} viewerState={game} locked={boardLocked} preview={!!selected} botTurn={botTurn}
                    controllers={controllers} botAction={botAction} terrainPlayback={terrainPlayback} viewMode={viewMode}
                    onViewModeChange={changeViewMode} mapTools={mapTools} fastBots={fastBots} />
                </MatchLeaveContext.Provider>
            </div>
            {victory && <button type="button" className="sk-reopen-victory" onClick={victoryInspection.reopen}>View result</button>}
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
                        {onLeave && (!currentHud || selected || boardState.G.draft) && <button type="button" className="sk-local-leave" onClick={onLeave}>Leave room</button>}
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
