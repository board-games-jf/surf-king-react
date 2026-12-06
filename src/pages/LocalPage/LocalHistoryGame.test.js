import React from 'react'
import { render, screen, fireEvent, within, act } from '@testing-library/react'
import LocalHistoryGame, { restoreState, describe, describeAction, HistoryAction } from './LocalHistoryGame'
import { Client } from 'boardgame.io/client'
import LocalPage from './index'
import { SurfboardHudContext } from '../../components/Board/PlayerControlDock'
import { LOCAL_MATCH_KEY, LOCAL_MATCH_SCHEMA, LOCAL_MATCH_RULES, loadLocalMatch, localMatchHead, saveLocalMatch } from './localMatchStorage'
import { r1DecisionView } from '../../game/bots/controllers'
import { chooseR1BotAction } from '../../game/bots/r1Policy'

import { SurfKingGame, setup as setupClassic } from '../../game/SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, setupR1 } from '../../game/r1/SurfKingR1'

jest.mock('./MatchSetup', () => function Setup({ onPlay }) {
    return <button onClick={() => onPlay({ numPlayers: 2, ruleset: 'R1', positions: 'random' })}>Choose saved match</button>
})

jest.mock('../../components/Board/Board', () => {
    const React = require('react')
    const { r1MoveTargets } = require('../../game/r1/SurfKingR1')
    const { editionMoveTargets } = require('../../game/editionPresentation')
    const PlayerSidebar = require('../../components/Board/PlayerSidebar').default
    const MatchUtilities = require('../../components/Board/MatchUtilities').default
    const { useSurfboardHud } = require('../../components/Board/PlayerControlDock')
    const MapCameraControls = require('../../map/views/Board3D/MapCameraControls').default
    return function MockBoard({ G, ctx, moves, viewMode, onViewModeChange, controllers, mapTools }) {
        const currentHud = useSurfboardHud()
        return <div>
            {currentHud && <MatchUtilities G={G}/>}
            <span data-testid="view-mode">{viewMode}</span>
            <MapCameraControls mapTools={mapTools} viewToggle={<button>Map view</button>}/>
            <PlayerSidebar G={G} ctx={ctx} controllers={controllers} onFocusPlayer={() => {}} />
            <button onClick={() => onViewModeChange(viewMode === '3d' ? '2d' : '3d')}>
                {viewMode === '3d' ? 'Switch to 2D view' : 'Switch to 3D view'}
            </button>
            <span data-testid="state">
                {ctx.currentPlayer}:
                {Object.values(G.players)
                    .map((p) => p.cellPosition)
                    .join(',')}
                :{G.deck.length}
            </span>
            {(G.ruleset === 'R1' ? r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx) : editionMoveTargets(G, ctx)).map((cell) => (
                <button key={cell} onClick={() => G.ruleset === 'R1' ? moves.quickManeuver(cell) : moves.maneuver(G.players[ctx.currentPlayer].cellPosition, cell)}>
                    Move {cell}
                </button>
            ))}
        </div>
    }
})

test('previews and forks an earlier state without losing the original timeline', () => {
    render(<LocalHistoryGame numPlayers={2} />)
    expect(screen.queryByRole('group', { name: 'Bot controls' })).not.toBeInTheDocument()
    const initial = screen.getByTestId('state').textContent
    const firstMoves = screen.getAllByRole('button', { name: /^Move \d/ })
    expect(firstMoves.length).toBeGreaterThan(1)
    const alternative = firstMoves[1].textContent
    fireEvent.click(firstMoves[0])
    const original = screen.getByTestId('state').textContent
    expect(original).not.toBe(initial)
    fireEvent.click(screen.getByRole('button', { name: /History/ }))
    fireEvent.click(screen.getByRole('button', { name: /Match started/ }))
    expect(screen.getByTestId('state')).toHaveTextContent(initial)
    fireEvent.click(screen.getByRole('button', { name: 'Play from here' }))
    expect(screen.getByTestId('state')).toHaveTextContent(initial)
    fireEvent.click(screen.getByRole('button', { name: alternative }))
    expect(screen.getByTestId('state').textContent).not.toBe(original)
    fireEvent.change(screen.getByLabelText('Timeline'), { target: { value: '0' } })
    const history = screen.getByRole('complementary', { name: 'Match history' })
    fireEvent.click(within(history).getByRole('button', { name: /P[12] · Move/ }))
    expect(screen.getByTestId('state')).toHaveTextContent(original)
    fireEvent.click(screen.getByRole('button', { name: 'Back to game' }))
    expect(screen.getByTestId('state').textContent).not.toBe(original)
})

test('restoring a snapshot preserves random state for subsequent dice rolls', () => {
    const game = {
        ...SurfKingR1,
        seed: 'history-test',
        setup: (ctx) => {
            const G = setupR1(ctx)
            G.turn = 2
            Object.values(G.players).forEach((player) => {
                player.cellPosition = 5
                player.energy = 3
            })
            return G
        },
    }
    const client = Client({ game, numPlayers: 2 })
    client.start()
    try {
        const snapshot = client.store.getState()
        const target = Number(snapshot.ctx.currentPlayer) === 0 ? 1 : 0
        client.moves.dropIn(5, 2, target)
        const first = client.store.getState()
        expect(first._stateID).toBeGreaterThan(snapshot._stateID)
        restoreState(client, snapshot)
        client.moves.dropIn(5, 2, target)
        const replay = client.store.getState()
        expect(replay.G.atkDices).toEqual(first.G.atkDices)
        expect(replay.G.defDices).toEqual(first.G.defDices)
        expect(replay.plugins.random).toEqual(first.plugins.random)
    } finally {
        client.stop()
    }
})


test('history descriptions use the played card from the original hand, not the new hand', () => {
    const previous = {
        ctx: { currentPlayer: '0' },
        G: { turn: 2, players: { 0: { cards: [{ Name: 'Jumping' }] } },
            cardVisualEvent: { id: 5, name: 'Stone', playerId: 0 } },
    }
    const state = {
        ctx: { currentPlayer: '1' },
        G: { turn: 3, players: { 0: { cards: [{ Name: 'Amulet' }] } },
            cardVisualEvent: { id: 6, name: 'Jumping', playerId: 0, to: 28 } },
        deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: 'useCard', playerID: '0', args: [0, 28] } } }],
    }
    expect(describe(state, previous)).toBe('P1 · Play card: Jumping · Hex 29')
    expect(describe({ ...state, G: { ...state.G, cardVisualEvent: previous.G.cardVisualEvent } }, previous))
        .toBe('P1 · Play card: Jumping · Hex 29')
    expect(describe({ ...state, G: { ...state.G, cardVisualEvent: previous.G.cardVisualEvent } }))
        .toBe('P1 · Play card · Hex 29')
    const alternative = { ...previous, G: { ...previous.G, players: { 0: { cards: [{ Name: 'Stone' }] } } } }
    expect(describe({ ...state, G: { ...state.G, cardVisualEvent: previous.G.cardVisualEvent } }, alternative))
        .toBe('P1 · Play card: Stone · Hex 29')
})

test('history distinguishes attack targets, position decisions and ordinary movement', () => {
    const previous = { ctx: { currentPlayer: '0' }, G: { pendingSwap: { targetPlayerId: 1 } } }
    const state = (type, args, G = {}) => ({
        G, deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type, args, playerID: '0' } } }],
    })
    expect(describe(state('dropIn', [7, 2, 1], { dropResult: { attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 } }), previous))
        .toBe('P1 · Drop In · P2 · Hex 8 · −1 target energy')
    expect(describe(state('resolveSwap', [true]), previous)).toBe('P1 · Swap positions · P2')
    expect(describe(state('resolveSwap', [false]), previous)).toBe('P1 · Stay')
    expect(describe(state('quickManeuver', [7], { players: { 0: { cellPosition: 14 } } }), previous))
        .toBe('P1 · Move · Hex 8 · Landed Hex 15')
    expect(describe(state('recover', []), previous)).toBe('P1 · Recover · +1 energy')
})


test('history renders actual player circles, shared card artwork and a hex badge instead of P labels', () => {
    const previous = { ctx: { currentPlayer: '2' }, G: { players: { 2: { cards: [{ Name: 'Sunburn' }] } } } }
    const state = { G: {}, deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: 'useCard', playerID: '2', args: [0, 7, 0] } } }] }
    const action = describeAction(state, previous)
    expect(action).toEqual({ playerId: 2, move: 'useCard', cardName: 'Sunburn', label: 'Play card: Sunburn',
        details: [{ kind: 'player', playerId: 0 }, { kind: 'hex', id: 7, landed: false }] })
    const { container } = render(<HistoryAction action={action} round={4} />)
    const actor = container.querySelector('.r1-history-actor')
    const target = container.querySelector('.r1-history-target')
    expect(actor).toHaveTextContent('3')
    expect(target).toHaveTextContent('1')
    expect(actor.style.getPropertyValue('--r1-player-color')).toBe('#38b4ae')
    expect(target.style.getPropertyValue('--r1-player-color')).toBe('#ffbb41')
    expect(container.querySelector('.r1-history-card-art')).toBeInTheDocument()
    expect(container.querySelector('.r1-hex-badge')).toHaveTextContent('8')
    expect(container).not.toHaveTextContent(/P[13]/)
    expect(describe(state, previous)).toBe('P3 · Play card: Sunburn · P1 · Hex 8')
})

test('Drop In loss uses compact energy chips and no card thumbnail', () => {
    const state = { G: { dropResult: { attackerId: 2, defenderId: 0, attackerLoss: 1, defenderLoss: 2 } },
        deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: 'dropIn', playerID: '2', args: [7, 2, 0] } } }] }
    const { container } = render(<HistoryAction action={describeAction(state)} round={4} />)
    expect(container.querySelectorAll('.r1-effect-chip[data-tone="bad"]')).toHaveLength(2)
    expect(container.querySelector('.r1-history-card-art')).not.toBeInTheDocument()
    expect(container).toHaveTextContent('−1 own')
    expect(container).toHaveTextContent('−2 target')
})


test('adaptive history shows contiguous numbers while retaining exact destination IDs', () => {
    const activeCellIds = [1, 2, 5, 8, 9, 12, 15, 16, 19, 22, 23, 26, 29, 30, 33, 36, 37, 40, 43, 44, 47, 50, 51]
    const previous = { G: { activeCellIds }, ctx: { currentPlayer: '0' } }
    const state = { G: { activeCellIds, players: { 0: { cellPosition: 12 } } }, deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: 'quickManeuver', playerID: '0', args: [8] } } }] }
    const action = describeAction(state, previous)
    expect(action.details).toEqual([{ kind: 'hex', id: 8, landed: false }, { kind: 'hex', id: 12, landed: true }])
    expect(describe(state, previous)).toBe('P1 · Move · Hex 4 · Landed Hex 6')
    const { container } = render(<HistoryAction action={action} round={1} activeCellIds={activeCellIds} />)
    expect(Array.from(container.querySelectorAll('.r1-hex-badge'), node => node.textContent)).toEqual(['4', '6'])
})

test('preserves 2D and 3D across history preview, view switching, return and fork', () => {
    render(<LocalHistoryGame numPlayers={2} />)
    const mode = () => screen.getByTestId('view-mode')
    const state = () => screen.getByTestId('state').textContent
    const switchTo = (view) => fireEvent.click(screen.getByRole('button', { name: 'Switch to ' + view + ' view' }))
    const initial = state()
    expect(mode()).toHaveTextContent('3d')
    switchTo('2D')
    fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
    const live = state()
    expect(live).not.toBe(initial)
    fireEvent.click(screen.getByRole('button', { name: /History/ }))
    const history = screen.getByRole('complementary', { name: 'Match history' })
    const previewInitial = () => fireEvent.click(within(history).getByRole('button', { name: /Match started/ }))
    previewInitial()
    expect(mode()).toHaveTextContent('2d')
    expect(state()).toBe(initial)
    switchTo('3D')
    expect(mode()).toHaveTextContent('3d')
    expect(state()).toBe(initial)
    fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
    expect(state()).toBe(initial)
    switchTo('2D')
    expect(state()).toBe(initial)
    fireEvent.click(screen.getByRole('button', { name: 'Back to game' }))
    expect(mode()).toHaveTextContent('2d')
    expect(state()).toBe(live)
    switchTo('3D')
    previewInitial()
    expect(mode()).toHaveTextContent('3d')
    switchTo('2D')
    fireEvent.click(screen.getByRole('button', { name: 'Play from here' }))
    expect(mode()).toHaveTextContent('2d')
    expect(state()).toBe(initial)
    expect(screen.getByLabelText('Timeline')).toHaveValue('1')
})


test('draft selection history can be previewed and forked without revealing hands', () => {
    render(<LocalHistoryGame numPlayers={2} gameDefinition={SurfKingR1StrategicDraft} />)
    const choices = screen.getAllByRole('button', { name: /^Hex / })
    const first = choices[0].textContent
    const second = choices[1].textContent
    fireEvent.click(choices[0])
    const completed = screen.getByTestId('state').textContent
    fireEvent.click(screen.getByRole('button', { name: /History/ }))
    fireEvent.click(screen.getByRole('button', { name: /Setup · Draft started/ }))
    expect(screen.getByRole('button', { name: first })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Play from here' }))
    fireEvent.click(screen.getByRole('button', { name: second }))
    expect(screen.getByTestId('state').textContent).not.toBe(completed)
    expect(screen.getAllByRole('button', { name: /Setup · P[12] · Choose start/ }).length).toBe(1)
})

const terrainHistoryFixture = (source = 'Shark', amount = 2, afterEnergy = 0, redirect = true, move = 'maneuver', args = [15]) => {
    const activeCellIds = [1, 2, 5, 8, 9, 12, 15, 16, 19, 22, 23, 26, 29, 30, 33, 36, 37, 40, 43, 44, 47, 50, 51]
    const previous = { ctx: { currentPlayer: '0' }, G: { activeCellIds, players: { 0: { cellPosition: 8, energy: 2, cards: [{ Name: 'Change' }] } }, pendingSwap: { targetPlayerId: 1 }, terrainEnergyEvent: { id: 4 }, cycloneTravelEvent: { id: 2 } } }
    const state = { G: { activeCellIds, players: { 0: { cellPosition: redirect ? 22 : 15, energy: afterEnergy } },
        terrainEnergyEvent: { id: 5, playerId: 0, source, amount, ...(source === 'Island' ? { direction: 'gain' } : {}) },
        cycloneTravelEvent: redirect ? { id: 3, playerId: 0, from: 8, via: 15, to: 22 } : previous.G.cycloneTravelEvent },
        deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: move, playerID: '0', args } } }] }
    return { state, previous, activeCellIds }
}

test('history groups Cyclone, landing hazard and fall in authoritative order', () => {
    const { state, previous, activeCellIds } = terrainHistoryFixture()
    const action = describeAction(state, previous)
    expect(action.details).toEqual([
        { kind: 'hex', id: 8, landed: false, origin: true },
        { kind: 'hex', id: 15, landed: false },
        { kind: 'terrain', name: 'Cyclone', from: 15, to: 22 },
        { kind: 'terrain', name: 'Shark', id: 22, delta: -2 },
        { kind: 'fall', text: 'Fell off the board' },
    ])
    expect(describe(state, previous)).toBe('P1 · Move · Hex 4 · Hex 7 · Cyclone: redirected Hex 7 → Hex 10 · Shark · Hex 10 · −2 energy · Fell off the board')
    const { container } = render(<HistoryAction action={action} round={3} activeCellIds={activeCellIds}/>)
    expect(container.querySelectorAll('.r1-history-entry')).toHaveLength(1)
    expect(Array.from(container.querySelectorAll('.r1-history-terrain'), node => node.dataset.terrain)).toEqual(['Cyclone', 'Shark'])
    expect(container.querySelector('.r1-history-fall')).toHaveTextContent('Fell off the board')
    expect(container.querySelector('.r1-history-terrain-list')).toHaveTextContent('−2')
})

test.each([['Stone', 1, 1], ['Storm', 1, 1], ['Shark', 2, 0], ['Island', 2, 4], ['Island', 0, 2]])('history shows actual %s delta %i', (source, amount, afterEnergy) => {
    const { state, previous } = terrainHistoryFixture(source, amount, afterEnergy, false)
    const effects = describeAction(state, previous).details.filter(d => d.kind === 'terrain')
    expect(effects).toEqual([{ kind: 'terrain', name: source, id: 15, delta: source === 'Island' ? amount : -amount }])
    if (amount === 0) expect(describe(state, previous)).toContain('Energy full')
})

test('history rejects persisted effects, non-entry actions, and events from another player', () => {
    const { state, previous } = terrainHistoryFixture()
    const effects = (s, p) => describeAction(s, p).details.filter(d => d.kind === 'terrain' || d.kind === 'fall')
    expect(effects(state, { ...previous, G: { ...previous.G, terrainEnergyEvent: state.G.terrainEnergyEvent, cycloneTravelEvent: state.G.cycloneTravelEvent } })).toEqual([])
    expect(effects(state, undefined)).toEqual([])
    for (const [move, args] of [['useCard', [0, 15]], ['pass', []], ['resolveSwap', [false]]]) {
        const f = terrainHistoryFixture('Shark', 2, 0, true, move, args)
        f.previous.G.players[0].cards = [{ Name: 'Jumping' }]
        expect(effects(f.state, f.previous)).toEqual([])
    }
    const other = { ...state, G: { ...state.G, terrainEnergyEvent: { ...state.G.terrainEnergyEvent, playerId: 1 }, cycloneTravelEvent: { ...state.G.cycloneTravelEvent, playerId: 1 } } }
    expect(effects(other, previous)).toEqual([])
})

test.each([['useCard', [0, 15, 1]], ['resolveSwap', [true]]])('terrain entry from %s keeps effects in the original action', (move, args) => {
    const { state, previous } = terrainHistoryFixture('Storm', 1, 1, true, move, args)
    expect(describeAction(state, previous).details.filter(d => d.kind === 'terrain').map(d => d.name)).toEqual(['Cyclone', 'Storm'])
})

test('Classic uses the same history, view switching and fork shell', () => {
    render(<LocalHistoryGame numPlayers={2} gameDefinition={SurfKingGame}/>)
    const initial = screen.getByTestId('state').textContent
    fireEvent.click(screen.getByRole('button', { name: 'Switch to 2D view' }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
    const moved = screen.getByTestId('state').textContent
    expect(moved).not.toBe(initial)
    fireEvent.click(screen.getByRole('button', { name: /History/ }))
    const history = screen.getByRole('complementary', { name: 'Match history' })
    expect(within(history).getByRole('button', { name: /P1 · Move · Hex/ })).toBeInTheDocument()
    fireEvent.click(within(history).getByRole('button', { name: /Match started/ }))
    expect(screen.getByTestId('state')).toHaveTextContent(initial)
    expect(screen.getByTestId('view-mode')).toHaveTextContent('2d')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to 3D view' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play from here' }))
    expect(screen.getByTestId('state')).toHaveTextContent(initial)
    expect(screen.getByTestId('view-mode')).toHaveTextContent('3d')
})

test('Classic history normalizes movement and nested card arguments without changing R1 signatures', () => {
    const ctx = { currentPlayer: '0', numPlayers: 2, phase: 'phaseB', random: { Number: () => .3 } }
    const G = setupClassic(ctx)
    G.players[0].cards = [{ Name: 'Sunburn' }]
    const previous = { ctx, G }
    const move = (type, args, updated = G) => ({ G: updated, deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type, args, playerID: '0' } } }] })
    expect(describe(move('maneuver', [0, 7], { ...G, players: { ...G.players, 0: { ...G.players[0], cellPosition: 7 } } }), previous)).toBe('P1 · Move · Hex 8')
    expect(describe(move('useCard', [0, [1]]), previous)).toBe('P1 · Play card: Sunburn · P2 · Hex 2')
})

test.each([SurfKingR1, SurfKingR1Adaptive, SurfKingGame])('$name bot turns reject human commands and pause in history', definition => {
    jest.useFakeTimers()
    const gameDefinition = { ...definition, seed: 'bot-history-regression' }
    const { unmount } = render(<LocalHistoryGame numPlayers={2} gameDefinition={gameDefinition} controllers={['easy', 'hard']} />)
    try {
        fireEvent.click(screen.getByRole('button', { name: /History/ }))
        const history = screen.getByRole('complementary', { name: 'Match history' })
        const entries = () => within(history).getAllByRole('listitem').length
        const botControls = screen.getByRole('group', { name: 'Bot controls' })
        expect(within(history).queryByRole('group', { name: 'Bot controls' })).not.toBeInTheDocument()
        expect(within(botControls).getByRole('button', { name: 'Fast bots' })).toHaveAttribute('aria-pressed', 'false')
        expect(screen.getByRole('button', { name: /Focus camera on Player .*Thinking/ })).toBeInTheDocument()
        expect(entries()).toBe(1)
        fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
        expect(entries()).toBe(1)
        fireEvent.click(screen.getByRole('button', { name: /Match started/ }))
        expect(screen.getByRole('button', { name: /Focus camera on Player .*Paused/ })).toBeInTheDocument()
        act(() => { jest.advanceTimersByTime(6000) })
        expect(entries()).toBe(1)
        fireEvent.click(screen.getByRole('button', { name: 'Back to game' }))
        act(() => { jest.advanceTimersByTime(3000) })
        expect(entries()).toBeGreaterThan(1)
        fireEvent.click(screen.getByRole('button', { name: 'Pause bots' }))
        expect(screen.getByRole('button', { name: 'Resume bots' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(screen.getByRole('button', { name: 'Fast bots' }))
        expect(screen.getByRole('button', { name: 'Normal speed' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(screen.getByRole('button', { name: 'Switch to 2D view' }))
        expect(screen.getByRole('button', { name: 'Resume bots' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Normal speed' })).toBeInTheDocument()
        const paused = entries()
        act(() => { jest.advanceTimersByTime(6000) })
        expect(entries()).toBe(paused)
    } finally {
        unmount()
        jest.useRealTimers()
    }
})

test('history reads the persistent public combat result even when the turn HUD is cleared', () => {
    const previous = { G: { ruleset: 'R1', players: { 0: { energy: 2 }, 1: { energy: 2 } } },
        ctx: { currentPlayer: '0' } }
    const state = { G: { ...previous.G, dropResult: null, combatVisualEvent: {
        id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 0 } },
        deltalog: [{ action: { type: 'MAKE_MOVE', payload: { type: 'dropIn', playerID: '0', args: [7, 1, 1] } } }] }
    expect(describeAction(state, previous).details).toContainEqual({ kind: 'energy', delta: -1, subject: 'own' })
})

test('history records consecutive Cyclone routes before final terrain and fall', () => {
    const { state, previous } = terrainHistoryFixture()
    const second = { id: 4, playerId: 0, from: 22, via: 22, to: 29 }
    state.G.cycloneTravelEvents = [state.G.cycloneTravelEvent, second]
    state.G.cycloneTravelEvent = second
    state.G.players[0].cellPosition = 29
    expect(describeAction(state, previous).details.filter(d => ['terrain', 'fall'].includes(d.kind))).toEqual([
        { kind: 'terrain', name: 'Cyclone', from: 15, to: 22 },
        { kind: 'terrain', name: 'Cyclone', from: 22, to: 29 },
        { kind: 'terrain', name: 'Shark', id: 29, delta: -2 },
        { kind: 'fall', text: 'Fell off the board' },
    ])
})

test('map tools and history open exclusively in the same utility area', () => {
    render(<LocalHistoryGame numPlayers={2}/>)
    const history = screen.getByRole('button', { name: /History/ })
    const map = screen.getByRole('button', { name: 'Show map controls' })
    expect(history.closest('.r1-history')).toContainElement(map)
    fireEvent.click(history)
    expect(screen.getByText('Match history')).toBeInTheDocument()
    fireEvent.click(map)
    expect(screen.queryByText('Match history')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Map view' })).toBeInTheDocument()
    fireEvent.click(history)
    expect(screen.getByText('Match history')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Map view' })).not.toBeInTheDocument()
})

test('local page restores the live branch and renderer, not the historical preview; leave requires confirmation', () => {
    localStorage.removeItem(LOCAL_MATCH_KEY)
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
    try {
        const first = render(<LocalPage/>)
        fireEvent.click(screen.getByText('Choose saved match'))
        const initial = screen.getByTestId('state').textContent
        fireEvent.click(screen.getByRole('button', { name: 'Switch to 2D view' }))
        fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
        const live = screen.getByTestId('state').textContent
        expect(live).not.toBe(initial)
        const saved = loadLocalMatch(localStorage).record
        expect(saved.viewMode).toBe('2d')
        expect(saved.nodes).toHaveLength(2)
        fireEvent.click(screen.getByRole('button', { name: /History/ }))
        fireEvent.click(screen.getByRole('button', { name: /Match started/ }))
        expect(screen.getByTestId('state')).toHaveTextContent(initial)
        expect(loadLocalMatch(localStorage).record).toEqual(saved)
        first.unmount()
        const second = render(<LocalPage/>)
        expect(screen.getByTestId('state')).toHaveTextContent(live)
        expect(screen.getByTestId('view-mode')).toHaveTextContent('2d')
        fireEvent.click(screen.getByRole('button', { name: /History/ }))
        fireEvent.click(screen.getByRole('button', { name: /Match started/ }))
        fireEvent.click(screen.getByRole('button', { name: 'Play from here' }))
        const forked = loadLocalMatch(localStorage).record
        expect(forked.activeBranch).toBe(1)
        expect(localMatchHead(forked).id).toBe(0)
        expect(forked.nodes).toHaveLength(2)
        second.unmount()
        render(<LocalPage/>)
        expect(screen.getByTestId('state')).toHaveTextContent(initial)
        fireEvent.click(screen.getByRole('button', { name: /History/ }))
        expect(screen.getByLabelText('Timeline')).toHaveValue('1')
        expect(screen.queryByRole('button', { name: 'Leave room' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
        const leave = screen.getByRole('button', { name: 'Leave match' })
        fireEvent.click(leave)
        expect(confirm).toHaveBeenCalledTimes(1)
        expect(loadLocalMatch(localStorage).status).toBe('ok')
        confirm.mockReturnValue(true)
        fireEvent.click(leave)
        expect(confirm).toHaveBeenCalledTimes(2)
        expect(loadLocalMatch(localStorage).status).toBe('empty')
        expect(screen.getByText('Choose saved match')).toBeInTheDocument()
    } finally {
        confirm.mockRestore()
        localStorage.removeItem(LOCAL_MATCH_KEY)
    }
})

test('a failed initial save is visible and the next accepted move can save the full history', () => {
    localStorage.removeItem(LOCAL_MATCH_KEY)
    const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('quota') })
    try {
        render(<LocalPage/>)
        fireEvent.click(screen.getByText('Choose saved match'))
        expect(screen.getByRole('alert')).toHaveTextContent('Local progress could not be saved')
        expect(loadLocalMatch(localStorage).status).toBe('empty')
        fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
        expect(loadLocalMatch(localStorage).record.nodes).toHaveLength(2)
        expect(screen.queryByText(/Local progress could not be saved/)).not.toBeInTheDocument()
    } finally {
        write.mockRestore()
        localStorage.removeItem(LOCAL_MATCH_KEY)
    }
})

function seededResumeFixture(finished) {
    const client = Client({ game: { ...SurfKingR1, seed: 'resume-boundaries' }, numPlayers: 2, debug: false })
    client.start()
    try {
        const first = client.store.getState()
        const advance = () => {
            const state = client.store.getState()
            const view = r1DecisionView(state.G, state.ctx)
            const move = chooseR1BotAction(view.G, view.ctx, 'medium')
            expect(move).not.toBeNull()
            client.moves[move.move](...move.args)
            expect(client.store.getState()._stateID).toBeGreaterThan(state._stateID)
        }
        advance()
        if (finished) {
            for (let count = 0; count < 900 && !client.store.getState().ctx.gameover; count++) advance()
            expect(client.store.getState().ctx.gameover).toBeTruthy()
        }
        const live = client.store.getState()
        const record = {
            schemaVersion: LOCAL_MATCH_SCHEMA, rulesVersion: LOCAL_MATCH_RULES,
            sessionId: 'boundary-' + finished, generation: 0,
            match: { numPlayers: 2, ruleset: 'R1', positions: 'random', ...(finished ? {} : { controllers: ['medium', 'medium'] }) },
            viewMode: '2d', nodes: [
                { id: 0, parent: null, state: first, action: { label: 'Match started', details: [] } },
                // A fixture of the restoration boundary, not a reconstruction of every command.
                { id: 1, parent: 0, state: live, action: { label: 'Saved action', details: [] } },
            ], branches: [{ id: 0, name: 'Original', head: 1 }], activeBranch: 0,
        }
        expect(saveLocalMatch(localStorage, record)).toEqual({ status: 'ok' })
        return loadLocalMatch(localStorage).record
    } finally { client.stop() }
}

test('restored bot uses the saved revision before its first timer and unmount cancels stale work', () => {
    localStorage.removeItem(LOCAL_MATCH_KEY)
    jest.useFakeTimers()
    let mounted
    try {
        const saved = seededResumeFixture(false)
        const state = localMatchHead(saved).state
        const reference = Client({ game: SurfKingR1, numPlayers: 2, debug: false })
        reference.start()
        let expected
        try {
            restoreState(reference, state)
            const view = r1DecisionView(state.G, state.ctx)
            const command = chooseR1BotAction(view.G, view.ctx, 'medium')
            reference.moves[command.move](...command.args)
            expected = JSON.parse(JSON.stringify(reference.store.getState()))
        } finally { reference.stop() }
        mounted = render(<LocalPage/>)
        expect(loadLocalMatch(localStorage).record).toEqual(saved)
        act(() => { jest.advanceTimersByTime(6000) })
        const after = loadLocalMatch(localStorage).record
        expect(after.nodes).toHaveLength(3)
        expect(localMatchHead(after).state).toEqual(expected)
        mounted.unmount()
        mounted = null
        act(() => { jest.advanceTimersByTime(6000) })
        expect(loadLocalMatch(localStorage).record).toEqual(after)
    } finally {
        mounted?.unmount()
        jest.useRealTimers()
        localStorage.removeItem(LOCAL_MATCH_KEY)
    }
})

test('restored finished match immediately shows result and rematch replaces the saved session', () => {
    localStorage.removeItem(LOCAL_MATCH_KEY)
    try {
        const saved = seededResumeFixture(true)
        render(<LocalPage/>)
        expect(screen.getByText(/wins!/)).toBeInTheDocument()
        expect(screen.queryByTestId('state')).not.toBeInTheDocument()
        expect(loadLocalMatch(localStorage).record).toEqual(saved)
        fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
        expect(screen.getByTestId('state')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'History' }))
        expect(screen.getByText('Match history')).toBeInTheDocument()
        expect(loadLocalMatch(localStorage).record).toEqual(saved)
        fireEvent.click(screen.getByRole('button', { name: 'View result' }))
        expect(screen.queryByTestId('victory-firework-burst')).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
        const next = loadLocalMatch(localStorage).record
        expect(next.sessionId).not.toBe(saved.sessionId)
        expect(next.match).toEqual(saved.match)
        expect(next.viewMode).toBe(saved.viewMode)
        expect(next.generation).toBe(0)
        expect(next.nodes).toHaveLength(1)
        expect(localMatchHead(next).state.ctx.gameover).toBeUndefined()
        expect(screen.getByTestId('state')).toBeInTheDocument()
    } finally { localStorage.removeItem(LOCAL_MATCH_KEY) }
})

test('a stale mounted session cannot overwrite a newer saved generation', () => {
    localStorage.removeItem(LOCAL_MATCH_KEY)
    try {
        render(<LocalPage/>)
        fireEvent.click(screen.getByText('Choose saved match'))
        const saved = loadLocalMatch(localStorage).record
        const newer = { ...saved, generation: saved.generation + 1, viewMode: '2d' }
        expect(saveLocalMatch(localStorage, newer, saved)).toEqual({ status: 'ok' })
        fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
        expect(screen.getByRole('alert')).toHaveTextContent('saved match changed in another session')
        expect(loadLocalMatch(localStorage).record).toEqual(newer)
    } finally { localStorage.removeItem(LOCAL_MATCH_KEY) }
})

test('expanded local history preserves selected state and can fork without losing the original timeline', () => {
    render(<LocalHistoryGame numPlayers={2}/>)
    const initial = screen.getByTestId('state').textContent
    fireEvent.click(screen.getAllByRole('button', { name: /^Move \d/ })[0])
    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    fireEvent.click(screen.getByRole('button', { name: 'Expand history' }))
    const modal = screen.getByRole('dialog', { name: 'Match history' })
    fireEvent.click(within(modal).getByRole('button', { name: /Match started/ }))
    expect(screen.getByTestId('state')).toHaveTextContent(initial)
    fireEvent.click(within(modal).getByRole('button', { name: 'Restore corner history' }))
    expect(modal).toHaveAttribute('data-history-layout', 'corner')
    expect(within(modal).getByRole('button', { name: /Match started/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(modal).getByRole('button', { name: 'Expand history' }))
    fireEvent.click(within(modal).getByRole('button', { name: 'Play from here' }))
    expect(within(modal).getByLabelText('Timeline')).toHaveValue('1')
    expect(within(modal).getByRole('option', { name: 'Original' })).toBeInTheDocument()
})

test('local history renders a fresh public 2×2 roll and does not replay stale dice', () => {
    const previous = {G:{ruleset:'R1',turn:2,players:{0:{energy:3},1:{energy:3}}},ctx:{currentPlayer:'0'}}
    const combatVisualEvent={id:1,attackerId:0,defenderId:1,attackerLoss:1,defenderLoss:1,attackerDice:[6,2],defenderDice:[5,3]}
    const state={G:{...previous.G,combatVisualEvent},deltalog:[{action:{type:'MAKE_MOVE',payload:{type:'dropIn',playerID:'0',args:[7,2,1]}}}]}
    const action=describeAction(state,previous)
    expect(action.details).toContainEqual({kind:'dice',attack:[6,2],defense:[5,3],attackerLoss:1,defenderLoss:1})
    const {container}=render(<SurfboardHudContext.Provider value={true}><HistoryAction action={action} round={2}/></SurfboardHudContext.Provider>)
    expect(container.querySelectorAll('.sk-dice-mark[data-outcome="win"]')).toHaveLength(2)
    expect(container.querySelectorAll('.sk-dice-mark[data-outcome="loss"]')).toHaveLength(2)
    expect(describeAction(state,{...previous,G:{...previous.G,combatVisualEvent}}).details.some(d=>d.kind==='dice')).toBe(false)
})
