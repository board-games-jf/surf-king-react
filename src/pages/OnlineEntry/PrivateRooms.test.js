import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import PrivateRooms from './PrivateRooms'
import { createOnlineMatch, supportsOnlineMatch } from '../../server/createOnlineMatch'
// The real 2D board and controls are exercised; WebGL is not available in Jest.
jest.mock('../../map/views/Board3D/Board3D', () => function MockBoard3D({ onUnavailable }) {
    const React = require('react')
    React.useEffect(() => { onUnavailable('WebGL unavailable in tests') }, [onUnavailable])
    return null
})
const { createPrivateRooms } = require('../../server/privateRooms.cjs')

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
    fireEvent.click(await screen.findByRole('button', { name: 'Start match' }))
    expect(await screen.findByRole('heading', { name: 'Private match' })).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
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
    expect(screen.queryByRole('button', { name: 'Play from here' })).not.toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
    mounted.unmount()
    render(<PrivateRooms adapter={adapterFor(friend)} subject={friend.subject} onBack={() => {}}/>)
    expect(await screen.findByRole('group', { name: 'Player control dock' })).toBeInTheDocument()
    expect(screen.queryByText(friend.subject)).not.toBeInTheDocument()
})
