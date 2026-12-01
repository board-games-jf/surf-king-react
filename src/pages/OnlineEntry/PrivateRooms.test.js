import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import PrivateRooms from './PrivateRooms'
import { createDraftMatch, supportsDraftMatch } from '../../server/createDraftMatch'
import { hexNumber } from '../../map/layout/hexNumber'
const { createPrivateRooms } = require('../../server/privateRooms.cjs')

test('ready host starts the real engine; a shared draft choice advances both member views', async () => {
    const service = createPrivateRooms({ authority: { createDraftMatch, supportsDraftMatch } })
    const host = { subject: 'internal-host', nickname: 'Wave' }
    const friend = { subject: 'internal-friend', nickname: 'Foam' }
    const created = service.handle(host, { action: 'create', setup: {
        ruleset: 'adaptive', positions: 'draft', numPlayers: 2, controllers: ['human','human'],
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
    expect(await screen.findByRole('heading', { name: 'Strategic Draft' })).toBeInTheDocument()
    const active = service.handle(host, { action: 'mine' }).room.match.currentPlayer
    const actor = active === 0 ? host : friend
    const other = active === 0 ? friend : host
    mounted.unmount()
    const actorAdapter = adapterFor(actor)
    const original = Object.getOwnPropertyDescriptor(window.crypto, 'randomUUID')
    Object.defineProperty(window.crypto, 'randomUUID', { configurable: true, value: () => 'draft-ui-command-00001' })
    try {
        render(<PrivateRooms adapter={actorAdapter} subject={actor.subject} onBack={() => {}}/>)
        const view = service.handle(actor, { action: 'mine' }).room.match
        const button = await screen.findByRole('button', { name: 'Hex ' + hexNumber(view.state.G.draft.available[0], view.state.G.activeCellIds) })
        fireEvent.click(button)
        expect(await screen.findByRole('heading', { name: 'Draft complete' })).toBeInTheDocument()
        await waitFor(() => expect(actorAdapter.roomRequest).toHaveBeenCalledWith(actor.subject, expect.objectContaining({
            action: 'matchCommand', expectedRevision: view.revision, matchId: view.id,
            intent: { type: 'chooseStart', args: [view.state.G.draft.available[0]] },
        })))
        expect(service.handle(other, { action: 'mine' }).room.match.stage).toBe('gameplay-pending')
        expect(screen.queryByText(actor.subject)).not.toBeInTheDocument()
    } finally {
        if (original) Object.defineProperty(window.crypto, 'randomUUID', original)
        else delete window.crypto.randomUUID
    }
})
