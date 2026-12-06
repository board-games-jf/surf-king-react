import React from 'react'
import intl from 'react-intl-universal'
import en from '../../../public/locales/en.json'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import HomePage from './index'
import { AppPreferencesContext } from '../../appPreferences'

jest.mock('../../components/CoastalHome/BeachAmbient', () => () => null)
beforeAll(() => intl.init({ currentLocale: 'en', locales: { en } }))

function Location() { return <output>{useLocation().pathname}</output> }

test('public Home renders the approved frame and legal links without local tools', () => {
    render(<MemoryRouter><HomePage development={false}><button>Real entry</button></HomePage></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /Find your.*next wave/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Real entry' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms')
    expect(screen.queryByRole('button', { name: 'Play local' })).not.toBeInTheDocument()
})

test('development Home navigates to the real local route', () => {
    render(<MemoryRouter><HomePage development/><Location/></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Play local' }))
    expect(screen.getByText('/local')).toBeInTheDocument()
})


test('development Home keeps player customization but no technical studio navigation', () => {
    render(<MemoryRouter><HomePage development/><Location/></MemoryRouter>)
    expect(screen.queryByRole('button', { name: 'Explore Obstacle gallery' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Explore Animation studio' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Explore Customize' }))
    expect(screen.getByText('/customize')).toBeInTheDocument()
})

test('Home presents Light and Sunset without changing stored preference identifiers', () => {
    const setTheme = jest.fn()
    render(<MemoryRouter><AppPreferencesContext.Provider value={{theme:'dark',locale:'en',setTheme}}>
        <HomePage development={false}/>
    </AppPreferencesContext.Provider></MemoryRouter>)
    const sunset = screen.getByRole('button',{name:'Sunset'})
    expect(sunset).toHaveAttribute('aria-pressed','true')
    expect(sunset.querySelector('svg')).toHaveAttribute('data-theme-icon','sunset')
    expect(screen.queryByRole('button',{name:'Dark'})).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:'Light'}))
    expect(setTheme).toHaveBeenCalledWith('light')
    fireEvent.click(sunset)
    expect(setTheme).toHaveBeenCalledWith('dark')
})
