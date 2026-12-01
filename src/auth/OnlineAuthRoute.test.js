import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import OnlineAuthRoute, { prepareOnlineAuthCallback } from './OnlineAuthRoute'
import { createConfiguredOnlineAuth, isOnlineAuthPreviewEnabled, takeOnlineCallback } from './onlineAuthPreview'

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }))
jest.mock('./onlineAuthPreview', () => ({
    createConfiguredOnlineAuth: jest.fn(),
    isOnlineAuthPreviewEnabled: jest.fn(),
    takeOnlineCallback: jest.fn(),
}))

const showRoute = () => render(<MemoryRouter><OnlineAuthRoute/></MemoryRouter>)

test('disabled preview leaves local play available and never initializes Auth', () => {
    isOnlineAuthPreviewEnabled.mockReturnValue(false)
    prepareOnlineAuthCallback()
    showRoute()
    expect(screen.getByText('Online identity is not available in this environment.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Play locally' })).toHaveAttribute('href', '/local')
    expect(takeOnlineCallback).not.toHaveBeenCalled()
    expect(createConfiguredOnlineAuth).not.toHaveBeenCalled()
})

test('enabled entry consumes callback once and reuses a single SDK adapter across navigation', async () => {
    isOnlineAuthPreviewEnabled.mockReturnValue(true)
    takeOnlineCallback.mockReturnValue({ code: 'fixture-code' })
    const adapter = {
        allowLinking: false,
        restore: jest.fn().mockResolvedValue({ status: 'signed-out' }),
        subscribe: jest.fn(() => () => {}),
    }
    createConfiguredOnlineAuth.mockReturnValue(adapter)
    prepareOnlineAuthCallback()
    expect(createConfiguredOnlineAuth).not.toHaveBeenCalled()
    const first = showRoute()
    expect(await screen.findByRole('button', { name: /Sign in with Google/ })).toBeInTheDocument()
    expect(adapter.restore).toHaveBeenNthCalledWith(1, { code: 'fixture-code' })
    first.unmount()
    showRoute()
    expect(await screen.findByRole('button', { name: /Sign in with Google/ })).toBeInTheDocument()
    await waitFor(() => expect(adapter.restore).toHaveBeenNthCalledWith(2, {}))
    expect(createConfiguredOnlineAuth).toHaveBeenCalledTimes(1)
})
