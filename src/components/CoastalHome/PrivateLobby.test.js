import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import PrivateLobby from './PrivateLobby'
import en from '../../../public/locales/en.json'

const t = (key, values = {}) => (en['ui.home.' + key] || key).replace(/\{(\w+)\}/g, (_, name) => values[name])
const room = { id: 'r', revision: 7, viewerSeat: 0, hostSeat: 0,
    setup: { numPlayers: 2 }, canStart: true, canLeave: true, startSupported: true,
    seats: [{ id: 0, controller: 'human', occupied: true, nickname: 'Host', ready: true },
        { id: 1, controller: 'hard', occupied: true, nickname: null, ready: true }] }

test('disconnected lobby locks commands and preserves refresh and non-destructive Back', () => {
    const onCommand = jest.fn(), onBack = jest.fn()
    render(<PrivateLobby room={room} invite="fixture-invite" connected={false} onCommand={onCommand} onBack={onBack} t={t}/>)
    for (const name of ['Replace invite', 'Copy invitation', 'Not ready', 'Start game', 'Leave room']) {
        expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    const group = screen.getByRole('group', { name: 'Change controller: Player 2' })
    expect(within(group).getByRole('button', { name: 'Bot · Easy' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh room' }))
    expect(onCommand).toHaveBeenCalledWith({ action: 'mine' })
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onCommand).toHaveBeenCalledTimes(1)
})

test('member projection never exposes invite or host actions even if an invite prop exists', () => {
    const onCommand = jest.fn()
    const memberRoom = { ...room, viewerSeat: 1, canStart: false,
        seats: [room.seats[0], { id: 1, controller: 'human', occupied: true, nickname: 'Friend', ready: false }] }
    render(<PrivateLobby room={memberRoom} invite="must-not-render" onCommand={onCommand} t={t}/>)
    expect(screen.queryByLabelText('Private invitation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Change controller:/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ready', exact: true }))
    expect(onCommand).toHaveBeenCalledWith({ action: 'ready', roomId: 'r', revision: 7, ready: true })
})
