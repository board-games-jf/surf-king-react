import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import AppRoutes from './Routes'
import en from '../public/locales/en.json'

jest.mock('./auth/OnlineAuthRoute', () => () => <h1>Home destination</h1>)
jest.mock('./pages/LocalPage', () => () => null)
jest.mock('./pages/RulesPage', () => () => null)
jest.mock('./pages/ObstacleGalleryPage', () => () => null)
jest.mock('./pages/BoardCatalogPage', () => () => null)
jest.mock('./pages/SurferStudioPage', () => ({ technicalReview }) => <h1>{technicalReview ? 'Technical rig review' : 'Player customization'}</h1>)

test('unmatched production hash route renders an element and returns home', async () => {
    await intl.init({ currentLocale: 'en', locales: { en } })
    window.location.hash = '#/unknown-route'
    try {
        render(<AppRoutes/>)
        expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Back home' }))
        expect(await screen.findByRole('heading', { name: 'Home destination' })).toBeInTheDocument()
    } finally { window.location.hash = '' }
})


test.each([
    ['/customize', 'Player customization'],
    ['/art-review', 'Technical rig review'],
    ['/surfers', 'Technical rig review'],
])('preserves %s with its intended creator mode during migration', async (path, title) => {
    window.location.hash = '#' + path
    try {
        render(<AppRoutes/>)
        expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    } finally { window.location.hash = '' }
})
