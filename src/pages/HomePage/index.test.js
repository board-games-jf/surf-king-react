import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HomePage from './index'

jest.mock('react-intl-universal', () => ({
    __esModule: true,
    default: { get: (key) => key },
}))

test('keeps the existing homepage links without exposing the board catalog', () => {
    render(
        <MemoryRouter>
            <HomePage />
        </MemoryRouter>
    )

    expect(screen.queryByText('home.catalog')).not.toBeInTheDocument()
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
        '/online',
        '/ai',
        '/local',
        '/obstacles',
        '/customize',
        '/animations',
    ])
})
