import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import OnlineEntry from './index'

const initial = {
    subject: 'verified-subject', isGuest: false,
    profile: { nickname: 'Google Name', avatar: 'google', photo: 'https://lh3.googleusercontent.com/photo', saved: false },
}

function mount(result, overrides = {}) {
    const adapter = {
        allowLinking: false,
        restore: jest.fn().mockResolvedValue(result),
        subscribe: jest.fn(() => () => {}),
        google: jest.fn().mockResolvedValue({ status: 'login-pending' }),
        guest: jest.fn(),
        saveProfile: jest.fn(),
        ...overrides,
    }
    render(<MemoryRouter><OnlineEntry adapter={adapter}/></MemoryRouter>)
    return adapter
}

test('online entry offers Google and Guest without an implicit sign-in', async () => {
    const adapter = mount({ status: 'signed-out' })
    fireEvent.click(await screen.findByRole('button', { name: /Continue as Guest/ }))
    expect(screen.getByRole('button', { name: 'Play as Guest' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Surfer' } })
    adapter.guest.mockResolvedValue({ status: 'ready', identity: { ...initial, isGuest: true, profile: { nickname: 'Surfer', avatar: 'default', photo: null, saved: true } } })
    fireEvent.click(screen.getByRole('button', { name: 'Play as Guest' }))
    await waitFor(() => expect(adapter.guest).toHaveBeenCalledWith('Surfer'))
    expect(await screen.findByRole('heading', { name: 'Guest profile' })).toBeInTheDocument()
    expect(adapter.google).not.toHaveBeenCalled()
})

test('verified Google profile prefills name and avatar and saves an edited nickname', async () => {
    const adapter = mount({ status: 'ready', identity: initial })
    const nickname = await screen.findByLabelText('Nickname')
    expect(nickname).toHaveValue('Google Name')
    expect(screen.getByRole('img', { name: 'Your profile avatar' })).toHaveAttribute('src', initial.profile.photo)
    fireEvent.change(nickname, { target: { value: 'Wave Rider' } })
    fireEvent.click(screen.getByLabelText('Default'))
    adapter.saveProfile.mockResolvedValue({ status: 'ready', identity: { ...initial, profile: { ...initial.profile, nickname: 'Wave Rider', avatar: 'default', saved: true } } })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    await waitFor(() => expect(adapter.saveProfile).toHaveBeenCalledWith(initial.subject, { nickname: 'Wave Rider', avatar: 'default' }))
    expect(await screen.findByRole('button', { name: /Play with Friends/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Quick Play/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Link Google' })).not.toBeInTheDocument()
})

test('blocked identity offers session verification, not a new account', async () => {
    mount({ status: 'blocked', message: 'Unexpected identity.' })
    expect(await screen.findByRole('button', { name: 'Check session' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sign in with Google/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Continue as Guest/ })).not.toBeInTheDocument()
})


test('link rejection remains visible after a session notification', async () => {
    const guest = { ...initial, isGuest: true, profile: { ...initial.profile, saved: true } }
    let notify
    const adapter = mount({ status: 'ready', identity: guest, message: 'Google could not be linked.' }, {
        subscribe: callback => { notify = callback; return () => {} },
    })
    expect(await screen.findByText('Google could not be linked.')).toBeInTheDocument()
    adapter.restore.mockResolvedValue({ status: 'ready', identity: guest })
    notify()
    await waitFor(() => expect(adapter.restore).toHaveBeenCalledTimes(2))
    expect(screen.getByText('Google could not be linked.')).toBeInTheDocument()
})

test('guest profile never displays the technical subject, even when linking is enabled', async () => {
    const guest = { ...initial, isGuest: true, profile: { ...initial.profile, saved: true } }
    mount({ status: 'ready', identity: guest }, { allowLinking: true })
    expect(await screen.findByRole('button', { name: 'Link Google' })).toBeInTheDocument()
    expect(screen.queryByText(/verified-subject/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Development identity/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your account' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Play with Friends/ })).toBeDisabled()
})
test('hosted guest can edit profile but cannot link before provider validation', async () => {
    const guest = { ...initial, isGuest: true, profile: { ...initial.profile, saved: true } }
    mount({ status: 'ready', identity: guest })
    expect(await screen.findByRole('heading', { name: 'Guest profile' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link Google' })).not.toBeInTheDocument()
    expect(screen.queryByText(/verified-subject/)).not.toBeInTheDocument()
})


test('enabled development entry creates a real room through the authenticated adapter', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const room = {
        id: 'opaque-room', revision: 1, setup: { ruleset: 'adaptive', positions: 'random', numPlayers: 2 },
        viewerSeat: 0, hostSeat: 0, inviteExpiresAt: Date.now() + 3600000, canStart: false,
        seats: [
            { id: 0, controller: 'human', occupied: true, nickname: 'Google Name', ready: false },
            { id: 1, controller: 'human', occupied: false, nickname: null, ready: false },
        ],
    }
    const invite = 'a'.repeat(43)
    let current = null
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action === 'mine') return { room: current }
        if (command.action === 'create') {
            current = room
            return { room: current, invite }
        }
        if (command.action === 'ready') {
            current = { ...current, revision: 2, seats: current.seats.map(s => s.id === 0 ? { ...s, ready: command.ready } : s) }
            return { room: current }
        }
        throw new Error('unexpected command')
    })
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: /Play with Friends/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Create private room' }))
    const submit = await screen.findByRole('button', { name: 'Create private room' })
    fireEvent.click(submit)
    expect(await screen.findByRole('heading', { name: 'You are the host' })).toBeInTheDocument()
    expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'create', setup: { numPlayers: 2, ruleset: 'adaptive', positions: 'random', controllers: ['human', 'human'] } })
    expect(screen.getByLabelText('Private invitation')).toHaveValue(window.location.origin + '/#/online?invite=' + invite)
    expect(screen.getByRole('button', { name: 'Start match' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Ready' }))
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'ready', roomId: room.id, revision: 1, ready: true }))
    expect(await screen.findByRole('button', { name: 'Not ready' })).toBeInTheDocument()
    expect(screen.queryByText(identity.subject)).not.toBeInTheDocument()
})

test('invited member cannot configure another player or start a match', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const room = {
        id: 'opaque-room', revision: 2, setup: { ruleset: 'adaptive', positions: 'random', numPlayers: 3 },
        viewerSeat: 1, hostSeat: 0, inviteExpiresAt: Date.now() + 3600000, canStart: false,
        seats: [
            { id: 0, controller: 'human', occupied: true, nickname: 'Host', ready: false },
            { id: 1, controller: 'human', occupied: true, nickname: 'Google Name', ready: false },
            { id: 2, controller: 'easy', occupied: true, nickname: 'Player 3 · Easy bot', ready: true },
        ],
    }
    const roomRequest = jest.fn(async () => ({ room }))
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: /Play with Friends/ }))
    expect(await screen.findByRole('heading', { name: 'Waiting for the host' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Replace invite' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start match' })).not.toBeInTheDocument()
})


test('Play vs Bots configures an implicit private solo match without a lobby or invitation', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action === 'mine') return { room: null }
        if (command.action === 'createSolo') return { room: {
            id: 'solo-room', viewerSeat: 0, hostSeat: 0, revision: 1,
            seats: [{ id: 0, controller: 'human' }, { id: 1, controller: 'medium' }],
            match: { id: 'solo-match', currentPlayer: 1, botStatus: 'thinking', state: null },
        } }
        throw Error('unexpected command')
    })
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: /Play vs Bots/ }))
    const start = await screen.findByRole('button', { name: 'Start private match' })
    fireEvent.click(start)
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(identity.subject, {
        action: 'createSolo', setup: { numPlayers: 2, ruleset: 'adaptive', positions: 'random', controllers: ['human','medium'] },
    }))
    expect(await screen.findByRole('heading', { name: 'Private match' })).toBeInTheDocument()
    expect(screen.getByText('Medium bot is playing.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Private invitation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ready' })).not.toBeInTheDocument()
})


test('Resume Game finds only the existing authorized match and never creates one', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action !== 'mine') throw Error('unexpected command')
        return { room: null }
    })
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: /Resume Game/ }))
    expect(await screen.findByText('No active private match for this account.')).toBeInTheDocument()
    expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'mine' })
    expect(screen.queryByRole('button', { name: 'Create private room' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join room' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(await screen.findByRole('button', { name: /Play with Friends/ })).toBeInTheDocument()
})
