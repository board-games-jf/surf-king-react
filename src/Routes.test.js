import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import AppRoutes from './Routes'
import en from '../public/locales/en.json'

jest.mock('./auth/OnlineAuthRoute', () => () => <h1>Home destination</h1>)
jest.mock('./pages/LocalPage', () => () => null)
jest.mock('./pages/RulesPage', () => () => null)
jest.mock('./pages/SurferStudioPage', () => ({ technicalReview }) => <h1>{technicalReview ? 'Technical rig review' : 'Player customization'}</h1>)

beforeAll(() => intl.init({ currentLocale: 'en', locales: { en } }))

test.each(['/unknown-route', '/obstacles', '/animations', '/catalog', '/surfers', '/art-review'])('unavailable application route %s renders an element and returns home', async path => {
    window.location.hash = '#' + path
    try {
        render(<AppRoutes/>)
        expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Back home' }))
        expect(await screen.findByRole('heading', { name: 'Home destination' })).toBeInTheDocument()
    } finally { window.location.hash = '' }
})


test('the application retains the player customization route', async () => {
    window.location.hash = '#/customize'
    try {
        render(<AppRoutes/>)
        expect(await screen.findByRole('heading', { name: 'Player customization' })).toBeInTheDocument()
    } finally { window.location.hash = '' }
})
