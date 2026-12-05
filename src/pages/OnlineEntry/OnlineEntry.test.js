import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import OnlineEntry from './index'
import intl from 'react-intl-universal'
import en from "../../../public/locales/en.json"

jest.mock("../../components/CoastalHome/BeachAmbient", () => () => null)
beforeAll(() => intl.init({ currentLocale: 'en', locales: { en } }))

const initial = {
    subject: 'verified-subject', isGuest: false,
    profile: { nickname: 'Google Name', avatar: 'google', photo: 'https://lh3.googleusercontent.com/photo', saved: false },
}

function mount(result, overrides = {}, route = '/online') {
    const adapter = {
        allowLinking: false,
        restore: jest.fn().mockResolvedValue(result),
        subscribe: jest.fn(() => () => {}),
        google: jest.fn().mockResolvedValue({ status: 'login-pending' }),
        guest: jest.fn(),
        saveProfile: jest.fn(),
        ...overrides,
    }
    render(<MemoryRouter initialEntries={[route]}><OnlineEntry adapter={adapter}/></MemoryRouter>)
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
    expect(await screen.findByRole('heading', { name: 'Welcome, Surfer' })).toBeInTheDocument()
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
    expect(await screen.findByRole('button', { name: 'Play' })).toBeDisabled()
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
    expect(screen.getByRole('heading', { name: 'Welcome, Google Name' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
})
test('hosted guest can edit profile but cannot link before provider validation', async () => {
    const guest = { ...initial, isGuest: true, profile: { ...initial.profile, saved: true } }
    mount({ status: 'ready', identity: guest })
    expect(await screen.findByRole('heading', { name: 'Welcome, Google Name' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link Google' })).not.toBeInTheDocument()
    expect(screen.queryByText(/verified-subject/)).not.toBeInTheDocument()
})


test('enabled development entry creates a real room through the authenticated adapter', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const room = {
        id: 'opaque-room', revision: 1, setup: { ruleset: 'adaptive', positions: 'random', numPlayers: 2 },
        viewerSeat: 0, hostSeat: 0, inviteExpiresAt: Date.now() + 3600000, canStart: false, canLeave: true, startSupported: true,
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
    fireEvent.click(await screen.findByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: '2', exact: true }))
    fireEvent.click(screen.getByRole('button', { name: 'All humans' }))
    const submit = await screen.findByRole('button', { name: 'Create private room' })
    await waitFor(() => expect(submit).toBeEnabled())
    fireEvent.click(submit)
    expect(await screen.findByRole('heading', { name: 'Private room' })).toBeInTheDocument()
    expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'create', setup: { numPlayers: 2, ruleset: 'adaptive', positions: 'random', controllers: ['human', 'human'] } })
    expect(screen.getByLabelText('Private invitation')).toHaveValue(window.location.origin + '/#/online?invite=' + invite)
    expect(screen.getByRole('button', { name: 'Start game' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Ready' }))
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'ready', roomId: room.id, revision: 1, ready: true }))
    expect(await screen.findByRole('button', { name: 'Not ready' })).toBeInTheDocument()
    expect(screen.queryByText(identity.subject)).not.toBeInTheDocument()
})

test('invited member cannot configure another player or start a match', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const room = {
        id: 'opaque-room', revision: 2, setup: { ruleset: 'adaptive', positions: 'random', numPlayers: 3 },
        viewerSeat: 1, hostSeat: 0, inviteExpiresAt: Date.now() + 3600000, canStart: false, canLeave: true, startSupported: true,
        seats: [
            { id: 0, controller: 'human', occupied: true, nickname: 'Host', ready: false },
            { id: 1, controller: 'human', occupied: true, nickname: 'Google Name', ready: false },
            { id: 2, controller: 'easy', occupied: true, nickname: 'Player 3 · Easy bot', ready: true },
        ],
    }
    const roomRequest = jest.fn(async () => ({ room }))
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: 'Join game' }))
    expect(await screen.findByRole('heading', { name: 'Private room' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Change controller:/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Private invitation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Replace invite' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument()
})


test('unified Play configures an implicit private solo match with Hard default without a lobby or invitation', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action === 'mine') return { room: null }
        if (command.action === 'createSolo') return { room: {
            id: 'solo-room', viewerSeat: 0, hostSeat: 0, revision: 1,
            seats: [{ id: 0, controller: 'human' }, { id: 1, controller: 'hard' }],
            match: { id: 'solo-match', currentPlayer: 1, botStatus: 'thinking', state: null },
        } }
        throw Error('unexpected command')
    })
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: 'Play' }))
    fireEvent.click(await screen.findByRole('button', { name: '2', exact: true }))
    const start = await screen.findByRole('button', { name: 'Start game' })
    await waitFor(() => expect(start).toBeEnabled())
    fireEvent.click(start)
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(identity.subject, {
        action: 'createSolo', setup: { numPlayers: 2, ruleset: 'adaptive', positions: 'random', controllers: ['human','hard'] },
    }))
    expect(await screen.findByRole('heading', { name: 'Private match' })).toBeInTheDocument()
    expect(screen.getByText('Bot · Hard is playing.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Private invitation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ready' })).not.toBeInTheDocument()
})


test('Resume Game finds only the existing authorized match and never creates one', async () => {
    const identity = { ...initial, profile: { ...initial.profile, saved: true } }
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action !== 'mine') throw Error('unexpected command')
        return { room: null }
    }).mockRejectedValueOnce(Error('TEMPORARY_UNAVAILABLE'))
    mount({ status: 'ready', identity }, { roomsAvailable: true, roomRequest })
    await waitFor(() => expect(roomRequest).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: /Resume Game/ }))
    expect(await screen.findByText('No active private match for this account.')).toBeInTheDocument()
    expect(roomRequest).toHaveBeenCalledWith(identity.subject, { action: 'mine' })
    expect(screen.queryByRole('button', { name: 'Create private room' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join room' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument()
})


const savedIdentity = { ...initial, profile: { ...initial.profile, saved: true } }
const recoveredMatch = {
    id: 'recovered-room', viewerSeat: 0, hostSeat: 0, revision: 5, canLeave: false,
    seats: [{ id: 0, controller: 'human' }, { id: 1, controller: 'easy' }],
    match: { id: 'recovered-match', revision: 17, currentPlayer: 0, state: null },
}

test('returning to Play Online automatically resumes an unfinished match without creating one', async () => {
    const roomRequest = jest.fn(async () => ({ room: recoveredMatch }))
    let notify
    const adapter = mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest,
        subscribe: callback => { notify = callback; return () => {} },
    })
    expect(await screen.findByRole('heading', { name: 'Private match' })).toBeInTheDocument()
    expect(roomRequest).toHaveBeenCalledWith(savedIdentity.subject, { action: 'mine' })
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(await screen.findByRole('button', { name: /Resume Game/ })).toBeInTheDocument()
    // Auth refresh must not trap the player in a resume loop.
    act(() => notify())
    await waitFor(() => expect(adapter.restore).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('heading', { name: 'Private match' })).not.toBeInTheDocument()
    expect(roomRequest.mock.calls.every(([, command]) => command.action === 'mine')).toBe(true)
})

test('a finished match does not automatically reopen or block fresh entry', async () => {
    const roomRequest = jest.fn(async () => ({ room: { ...recoveredMatch, canLeave: true } }))
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    await waitFor(() => expect(roomRequest).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: 'Play' })).toBeEnabled()
    expect(screen.queryByRole('heading', { name: 'Private match' })).not.toBeInTheDocument()
})

test('late automatic discovery cannot override a deliberate Play selection', async () => {
    let resolveDiscovery
    const roomRequest = jest.fn()
        .mockImplementationOnce(() => new Promise(resolve => { resolveDiscovery = resolve }))
        .mockResolvedValue({ room: null })
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    await waitFor(() => expect(resolveDiscovery).toBeDefined())
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(await screen.findByRole('button', { name: 'Start game' })).toBeInTheDocument()
    await act(async () => { resolveDiscovery({ room: recoveredMatch }) })
    expect(screen.getByRole('button', { name: 'Start game' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Private match' })).not.toBeInTheDocument()
})

test('incoming invitation retains the explicit join flow without entry discovery', async () => {
    const invite = 'a'.repeat(43)
    const roomRequest = jest.fn(async () => ({ room: null }))
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest }, '/online?invite=' + invite)
    expect(await screen.findByLabelText('Invitation code or link')).toHaveValue(invite)
    await waitFor(() => expect(roomRequest).toHaveBeenCalledTimes(1))
    expect(roomRequest).toHaveBeenCalledWith(savedIdentity.subject, { action: 'mine' })
})

test('failed automatic discovery leaves explicit Resume available', async () => {
    const roomRequest = jest.fn().mockRejectedValueOnce(Error('TEMPORARY_UNAVAILABLE')).mockResolvedValue({ room: null })
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    await waitFor(() => expect(roomRequest).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: /Resume Game/ }))
    expect(await screen.findByText('No active private match for this account.')).toBeInTheDocument()
})

test('rooms disabled never triggers automatic room discovery', async () => {
    const roomRequest = jest.fn()
    const first = mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: false, roomRequest })
    expect(await screen.findByRole('button', { name: /Resume Game/ })).toBeDisabled()
    expect(first.roomRequest).not.toHaveBeenCalled()
})

test('unsaved identity never triggers automatic room discovery', async () => {
    const roomRequest = jest.fn()
    mount({ status: 'ready', identity: initial }, { roomsAvailable: true, roomRequest })
    expect(await screen.findByRole('button', { name: 'Save profile' })).toBeEnabled()
    expect(roomRequest).not.toHaveBeenCalled()
})

test('saved profile is editable on demand and a confirmed Guest exit uses the verified subject', async () => {
    const guest = { ...savedIdentity, isGuest: true, profile: { ...savedIdentity.profile, avatar: 'default' } }
    const signOut = jest.fn().mockResolvedValue({ status: 'signed-out' })
    const adapter = mount({ status: 'ready', identity: guest }, { signOut })
    expect(await screen.findByRole('heading', { name: 'Welcome, Google Name' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Nickname')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
    expect(screen.getByLabelText('Nickname')).toHaveValue('Google Name')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(adapter.saveProfile).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm sign out' }))
    await waitFor(() => expect(signOut).toHaveBeenCalledWith(guest.subject))
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
})

test('verified Join remains separate from creation and validates the invitation before submitting', async () => {
    const invite = 'b'.repeat(43)
    const roomRequest = jest.fn(async () => ({ room: null }))
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: 'Join game' }))
    const field = await screen.findByLabelText('Invitation code or link')
    await waitFor(() => expect(field).toBeEnabled())
    fireEvent.change(field, { target: { value: 'invalid' } })
    expect(screen.getByRole('button', { name: 'Join room' })).toBeDisabled()
    fireEvent.change(field, { target: { value: invite } })
    fireEvent.click(screen.getByRole('button', { name: 'Join room' }))
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(savedIdentity.subject, { action: 'join', invite }))
    expect(roomRequest.mock.calls.some(([, command]) => ['create', 'createSolo'].includes(command.action))).toBe(false)
})

test('host lobby uses the current revision for direct controller edits and Back preserves membership', async () => {
    let room = {
        id: 'lobby-room', revision: 3, viewerSeat: 0, hostSeat: 0,
        setup: { numPlayers: 3, ruleset: 'adaptive', positions: 'random' },
        canStart: false, canLeave: true, startSupported: true,
        seats: [
            { id: 0, controller: 'human', occupied: true, nickname: 'Google Name', ready: true },
            { id: 1, controller: 'human', occupied: true, nickname: 'Friend', ready: true },
            { id: 2, controller: 'hard', occupied: true, nickname: 'Bot', ready: true },
        ],
    }
    const roomRequest = jest.fn(async (_subject, command) => {
        if (command.action === 'mine') return { room }
        if (command.action === 'setController') {
            room = { ...room, revision: 4, seats: room.seats.map(seat => seat.id === 2
                ? { ...seat, controller: 'easy' } : { ...seat, ready: false }) }
            return { room }
        }
        throw Error('unexpected command')
    })
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    fireEvent.click(await screen.findByRole('button', { name: 'Play' }))
    const group = await screen.findByRole('group', { name: 'Change controller: Player 3' })
    expect(screen.queryByRole('group', { name: 'Change controller: Player 2' })).not.toBeInTheDocument()
    const easy = within(group).getByRole('button', { name: 'Bot · Easy' })
    fireEvent.click(within(group).getByRole('button', { name: 'Bot · Hard' }))
    expect(roomRequest.mock.calls.some(([, command]) => command.action === 'setController')).toBe(false)
    fireEvent.click(easy)
    await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(savedIdentity.subject,
        { action: 'setController', roomId: room.id, revision: 3, seat: 2, controller: 'easy' }))
    await waitFor(() => expect(easy).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByRole('button', { name: 'Ready', exact: true })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(roomRequest.mock.calls.some(([, command]) => command.action === 'leave')).toBe(false)
})

test.each([
    ['login-pending', 'Cancel sign-in', 'cancelGoogle'],
    ['link-pending', 'Check cancelled linking', 'cancelLink'],
])('pending %s requires explicit consent closure before cancelling', async (status, label, method) => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
    try {
        const cancel = jest.fn().mockResolvedValue({ status: 'signed-out' })
        const adapter = mount({ status, message: 'Complete Google consent.' }, { [method]: cancel })
        const button = await screen.findByRole('button', { name: label })
        expect(button).toHaveClass('sk-next-action')
        expect(screen.queryByRole('button', { name: /Sign in with Google/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /Continue as Guest/ })).not.toBeInTheDocument()
        fireEvent.click(button)
        expect(confirm).toHaveBeenCalledWith('Confirm the earlier consent page is closed before cancelling.')
        expect(cancel).not.toHaveBeenCalled()
        confirm.mockReturnValue(true)
        fireEvent.click(button)
        await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1))
        expect(await screen.findByRole('button', { name: /Sign in with Google/ })).toBeInTheDocument()
        expect(adapter.google).not.toHaveBeenCalled()
        expect(adapter.guest).not.toHaveBeenCalled()
    } finally { confirm.mockRestore() }
})
test('session restore rejection exposes the shared retry control without creating another identity', async () => {
    const restore = jest.fn().mockRejectedValueOnce(new Error('unavailable')).mockResolvedValue({ status: 'signed-out' })
    const adapter = mount(null, { restore })
    const check = await screen.findByRole('button', { name: 'Check session' })
    expect(screen.getByRole('alert')).toHaveTextContent('Authentication could not be verified.')
    fireEvent.click(check)
    expect(await screen.findByRole('button', { name: /Sign in with Google/ })).toBeInTheDocument()
    expect(restore).toHaveBeenCalledTimes(2)
    expect(adapter.google).not.toHaveBeenCalled()
    expect(adapter.guest).not.toHaveBeenCalled()
})


test('Resume recovery refresh remains account scoped and never creates or leaves a room', async () => {
    const roomRequest = jest.fn().mockRejectedValueOnce(Error('TEMPORARY_UNAVAILABLE'))
        .mockRejectedValueOnce(Error('unexpected private detail')).mockResolvedValue({ room: null })
    mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
    await waitFor(() => expect(roomRequest).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: /Resume Game/ }))
    expect(await screen.findByText('Connection to the private room is unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('unexpected private detail')).not.toBeInTheDocument()
    const refresh = screen.getByRole('button', { name: 'Refresh room' })
    expect(refresh).toHaveClass('sk-next-action')
    await waitFor(() => expect(refresh).toBeEnabled())
    fireEvent.click(refresh)
    expect(await screen.findByText('No active private match for this account.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(roomRequest.mock.calls.every(([subject, command]) => subject === savedIdentity.subject && command.action === 'mine')).toBe(true)
})


test('online match navigation refreshes only the authorized account and keeps abandonment explicit', async () => {
    const room = { ...recoveredMatch, canAbandon: true, seats: [{ id: 0, controller: 'human', occupied: true }, { id: 1, controller: 'human', occupied: true }] }
    const roomRequest = jest.fn(async (_subject, command) => ({ room: command.action === 'abandon' ? null : room }))
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
    try {
        mount({ status: 'ready', identity: savedIdentity }, { roomsAvailable: true, roomRequest })
        const abandon = await screen.findByRole('button', { name: 'Abandon match' })
        expect(abandon).toHaveClass('sk-next-action')
        expect(screen.getByRole('heading', { name: 'Match unavailable' })).toBeInTheDocument()
        fireEvent.click(abandon)
        expect(confirm).toHaveBeenCalledWith(expect.stringContaining('A Medium bot will take your place.'))
        expect(roomRequest.mock.calls.every(([, command]) => command.action === 'mine')).toBe(true)
        confirm.mockReturnValue(true)
        fireEvent.click(abandon)
        await waitFor(() => expect(roomRequest).toHaveBeenCalledWith(savedIdentity.subject, {
            action: 'abandon', roomId: room.id, revision: room.revision, matchId: room.match.id,
            expectedRevision: room.match.revision, confirmed: true
        }))
        expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument()
    } finally { confirm.mockRestore() }
})
