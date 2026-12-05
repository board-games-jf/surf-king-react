import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AppPreferencesContext } from '../../appPreferences'
import ErrorPage from './index'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
test.each(Object.keys(locales))('unavailable page uses the shared theme and returns home in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    render(<AppPreferencesContext.Provider value={{ theme: 'dark', locale, setTheme: jest.fn(), changeLocale: jest.fn() }}>
        <MemoryRouter initialEntries={['/unavailable']}>
            <Routes><Route path="/" element={<h1>Home destination</h1>}/><Route path="*" element={<ErrorPage/>}/></Routes>
        </MemoryRouter>
    </AppPreferencesContext.Provider>)
    expect(screen.getByRole('heading', { name: catalog['error.not_found'] }).closest('.sk-next')).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByText(catalog['error.not_found_description'])).toBeInTheDocument()
    expect(screen.queryByText('/unavailable')).not.toBeInTheDocument()
    const home = screen.getByRole('button', { name: catalog['ui.home.back'] })
    expect(home).toHaveClass('sk-next-action')
    fireEvent.click(home)
    expect(screen.getByRole('heading', { name: 'Home destination' })).toBeInTheDocument()
})
