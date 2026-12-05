import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import OnlineAuthRoute, { prepareOnlineAuthCallback } from './OnlineAuthRoute'
import { createConfiguredOnlineAuth, isOnlineAuthEnabled, takeOnlineCallback } from './onlineAuthPreview'
import intl from 'react-intl-universal'
import en from "../../public/locales/en.json"

jest.mock("../components/CoastalHome/BeachAmbient", () => () => null)
beforeAll(() => intl.init({ currentLocale: 'en', locales: { en } }))

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }))
jest.mock('./onlineAuthPreview', () => ({
    createConfiguredOnlineAuth: jest.fn(),
    isOnlineAuthEnabled: jest.fn(),
    takeOnlineCallback: jest.fn(),
}))

const showRoute = () => render(<MemoryRouter><OnlineAuthRoute/></MemoryRouter>)

test('disabled production-like configuration hides local play and never initializes Auth', () => {
    isOnlineAuthEnabled.mockReturnValue(false)
    prepareOnlineAuthCallback()
    showRoute()
    expect(screen.getByText('Online identity is not available in this environment.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play local' })).not.toBeInTheDocument()
    expect(takeOnlineCallback).not.toHaveBeenCalled()
    expect(createConfiguredOnlineAuth).not.toHaveBeenCalled()
})

test('enabled entry consumes callback once and reuses a single SDK adapter across navigation', async () => {
    isOnlineAuthEnabled.mockReturnValue(true)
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
