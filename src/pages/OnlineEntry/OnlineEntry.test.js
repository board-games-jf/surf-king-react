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
