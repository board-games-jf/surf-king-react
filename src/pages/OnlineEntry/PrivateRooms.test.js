import React from 'react'
import { fireEvent, render as renderView, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import intl from 'react-intl-universal'
import en from '../../../public/locales/en.json'
import PrivateRooms from './PrivateRooms'
import { createOnlineMatch, supportsOnlineMatch, restoreOnlineMatch } from '../../server/createOnlineMatch'
// The real 2D board and controls are exercised; WebGL is not available in Jest.
jest.mock('../../map/views/Board3D/Board3D', () => function MockBoard3D({ onUnavailable }) {
    const React = require('react')
    React.useEffect(() => { onUnavailable('WebGL unavailable in tests') }, [onUnavailable])
    return null
})
const { createPrivateRooms } = require('../../server/privateRooms.cjs')
jest.mock('../../components/CoastalHome/BeachAmbient', () => () => null)
beforeAll(() => intl.init({ currentLocale: 'en', locales: { en } }))
const render = element => renderView(<MemoryRouter>{element}</MemoryRouter>)

test('ready host starts Dynamic Random directly on the shared game board', async () => {
    const service = createPrivateRooms({ authority: { createOnlineMatch, supportsOnlineMatch } })
    const host = { subject: 'internal-host', nickname: 'Wave' }
    const friend = { subject: 'internal-friend', nickname: 'Foam' }
    const created = service.handle(host, { action: 'create', setup: {
        ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'],
    } })
    const joined = service.handle(friend, { action: 'join', invite: created.invite }).room
    const hostReady = service.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true }).room
    service.handle(friend, { action: 'ready', roomId: joined.id, revision: hostReady.revision, ready: true })
    const adapterFor = actor => ({
        roomRequest: jest.fn(async (_subject, command) => service.handle(actor, command)),
    })
    const hostAdapter = adapterFor(host)
    const mounted = render(<PrivateRooms adapter={hostAdapter} subject={host.subject} onBack={() => {}}/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }))
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
    // The live frame no longer renders a redundant match heading above the board.
    expect(screen.queryByRole('heading', { name: 'Private match' })).not.toBeInTheDocument()
    // CoastalHud.css exposes the legacy-hidden utilities in the real browser.
    // Jest does not load that stylesheet; locate the real labeled controls by markup.
    fireEvent.click(screen.getByLabelText('Settings', { selector: 'button' }))
    expect(screen.getByLabelText('Private match', { selector: 'section' })).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Close match utility', { selector: 'button' }))
    expect(screen.queryByRole('heading', { name: 'Strategic Draft' })).not.toBeInTheDocument()
    const hostView = service.handle(host, { action: 'mine' }).room.match
    const friendView = service.handle(friend, { action: 'mine' }).room.match
    expect(hostView.stage).toBe('gameplay')
    expect(friendView.id).toBe(hostView.id)
    expect(friendView.revision).toBe(hostView.revision)
    expect(hostView.state.G.players[1].hand).toBeUndefined()
    expect(friendView.state.G.players[0].hand).toBeUndefined()
    expect(screen.queryByText(host.subject)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    expect(await screen.findByText('No actions yet.')).toBeInTheDocument()
    expect(hostAdapter.roomRequest).toHaveBeenCalledWith(host.subject, { action: 'history', roomId: joined.id, matchId: hostView.id, beforeRevision: null })
    fireEvent.click(screen.getByRole('button', { name: 'Expand history' }))
    expect(screen.getByRole('dialog', { name: 'Match history' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByText('No actions yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play from here' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restore corner history' }))
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
    mounted.unmount()
    render(<PrivateRooms adapter={adapterFor(friend)} subject={friend.subject} onBack={() => {}}/>)
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
    expect(screen.queryByText(friend.subject)).not.toBeInTheDocument()
})


test('host and friend explicitly enter a fresh rematch lobby from recovered terminal results', async () => {
    const authority = { createOnlineMatch, supportsOnlineMatch, restoreOnlineMatch }
    const original = createPrivateRooms({ authority })
    const host = { subject: 'internal-rematch-host', nickname: 'Wave' }
    const friend = { subject: 'internal-rematch-friend', nickname: 'Foam' }
    const created = original.handle(host, { action: 'create', setup: {
        ruleset: 'adaptive', positions: 'random', numPlayers: 2, controllers: ['human','human'],
    } })
    const joined = original.handle(friend, { action: 'join', invite: created.invite }).room
    const ready = original.handle(host, { action: 'ready', roomId: joined.id, revision: joined.revision, ready: true }).room
    const both = original.handle(friend, { action: 'ready', roomId: joined.id, revision: ready.revision, ready: true }).room
    const finished = original.handle(host, { action: 'startMatch', roomId: joined.id, revision: both.revision }).room
    const checkpoint = original.checkpoint()
    // Trusted terminal UI fixture; actual victory legality is exercised elsewhere.
    const state = checkpoint.rooms[0].match.record.state
    state.G.winner = 1
    state.G.winnerReason = 'dominion'
    state.ctx.gameover = { winner: 1 }
    original.stop()
    const service = createPrivateRooms({ authority, restoredCheckpoint: checkpoint })
    const adapterFor = actor => ({
        roomRequest: jest.fn(async (_subject, command) => service.handle(actor, command)),
    })
    const hostAdapter = adapterFor(host)
    const hostMount = render(<PrivateRooms adapter={hostAdapter} subject={host.subject} resumeOnly onBack={() => {}}/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Play again' }))
    expect(await screen.findByText('Rematch · Everyone must be ready again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start game' })).toBeDisabled()
    expect(hostAdapter.roomRequest).toHaveBeenCalledWith(host.subject, {
        action: 'rematch', roomId: joined.id, revision: finished.revision, matchId: finished.match.id,
    })
    const newRoom = service.handle(host, { action: 'mine' }).room
    expect(newRoom.id).not.toBe(joined.id)
    expect(service.handle(friend, { action: 'mine' }).room.match.id).toBe(finished.match.id)
    hostMount.unmount()
    const friendMount = render(<PrivateRooms adapter={adapterFor(friend)} subject={friend.subject} resumeOnly onBack={() => {}}/>)
    fireEvent.click(await screen.findByRole('button', { name: 'Join rematch' }))
    expect(await screen.findByText('Rematch · Everyone must be ready again.')).toBeInTheDocument()
    expect(service.handle(friend, { action: 'mine' }).room.id).toBe(newRoom.id)
    expect(screen.getByRole('button', { name: 'Ready' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument()
    friendMount.unmount()
    service.stop()
})


test('active abandonment requires explicit confirmation and does not run on Back', async () => {
    const room = { id: 'active-room', revision: 3, viewerSeat: 0, hostSeat: 0, canAbandon: true, canLeave: false,
        seats: [{ id: 0, controller: 'human', occupied: true }, { id: 1, controller: 'human', occupied: true }],
        match: { id: 'active-match', revision: 7, currentPlayer: 1, state: null } }
    const onBack = jest.fn()
    const roomRequest = jest.fn(async (_subject, input) => ({ room: input.action === 'abandon' ? null : room }))
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
    try {
        render(<PrivateRooms adapter={{ roomRequest }} subject="verified-user" onBack={onBack}/>)
        const abandon = await screen.findByRole('button', { name: 'Abandon match' })
        fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
        expect(onBack).toHaveBeenCalledTimes(1)
        expect(roomRequest).toHaveBeenCalledTimes(1)
        fireEvent.click(abandon)
        expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Medium bot'))
        expect(roomRequest).toHaveBeenCalledTimes(1)
        confirm.mockReturnValue(true)
        fireEvent.click(abandon)
        expect(await screen.findByRole('heading', { name: 'Private room' })).toBeInTheDocument()
        expect(roomRequest).toHaveBeenCalledWith('verified-user', { action: 'abandon', roomId: room.id,
            revision: room.revision, matchId: room.match.id, expectedRevision: room.match.revision, confirmed: true })
    } finally { confirm.mockRestore() }
})
