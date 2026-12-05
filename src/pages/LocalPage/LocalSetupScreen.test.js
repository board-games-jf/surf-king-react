import React from 'react'
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import intl from 'react-intl-universal'
import MatchSetup from './MatchSetup'
import { LocalSetupFrame, LocalRecovery, LocalSaveWarning } from './LocalSetupScreen'
import { AppPreferencesContext } from '../../appPreferences'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
const context = (theme = 'light', locale = 'en') => ({ theme, locale, setTheme: jest.fn(), changeLocale: jest.fn() })
const shell = (child, theme, locale) => <AppPreferencesContext.Provider value={context(theme, locale)}>
    <LocalSetupFrame>{child}</LocalSetupFrame>
</AppPreferencesContext.Provider>

beforeEach(async () => { await intl.init({ currentLocale: 'en', locales }) })
afterEach(async () => { await intl.init({ currentLocale: 'en', locales }) })

test.each([
    ['adaptive', 'random', 2, '22'],
    ['adaptive', 'draft', 7, '50'],
    ['R1', 'random', 7, '53'],
    ['legacy', 'random', 7, '53'],
])('current setup retains %s / %s / %i', (ruleset, positions, numPlayers, hexes) => {
    const play = jest.fn()
    render(shell(<MatchSetup current initialSetup={{ ruleset, positions, numPlayers }} onPlay={play}/>))
    const summary = screen.getByRole('region', { name: 'Match summary' })
    expect(within(summary).getByText(hexes)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toHaveClass('sk-next-action')
    expect(screen.queryByRole('group', { name: 'Starting positions' }) !== null).toBe(ruleset === 'adaptive')
    expect(play).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'vs AI' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(play).toHaveBeenCalledWith({ ruleset, positions, numPlayers, controllers: ['human', ...Array(numPlayers - 1).fill('hard')] })
})

test('current setup keeps selected seats, draft and count through theme and language changes', async () => {
    const play = jest.fn()
    const { rerender } = render(shell(<MatchSetup current onPlay={play}/>))
    fireEvent.click(screen.getByRole('button', { name: /Competition/ }))
    fireEvent.click(screen.getByRole('button', { name: '4 players' }))
    fireEvent.click(screen.getByRole('button', { name: /Strategic Draft Experimental/ }))
    fireEvent.click(screen.getByRole('button', { name: 'vs AI' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Player 3' })).getByRole('button'))
    const dialog = screen.getByRole('dialog', { name: 'Player controller options' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Bot · Easy' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await intl.init({ currentLocale: 'fr', locales })
    rerender(shell(<MatchSetup current onPlay={play}/>, 'dark', 'fr'))
    expect(screen.getByRole('heading', { name: fr['ui.local.start'] })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: fr['ui.local.summary'] }).closest('.sk-next')).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByRole('button', { name: '4 joueurs' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: fr['ui.home.play'] }))
    expect(play).toHaveBeenCalledWith({ ruleset: 'adaptive', positions: 'draft', numPlayers: 4, controllers: ['human', 'hard', 'easy', 'hard'] })
})

test.each(Object.keys(locales))('localized setup and recovery messages exist and match placeholders in %s', async locale => {
    const catalog = locales[locale]
    for (const key of Object.keys(en).filter(key => key.startsWith('ui.local.'))) {
        expect(typeof catalog[key]).toBe('string')
        expect(catalog[key].trim()).not.toBe('')
        expect((catalog[key].match(/\{\w+\}/g) || []).sort()).toEqual((en[key].match(/\{\w+\}/g) || []).sort())
    }
    await intl.init({ currentLocale: locale, locales })
    const discard = jest.fn()
    const { rerender } = render(shell(<LocalRecovery status="corrupt" onDiscard={discard}/>, 'dark', locale))
    expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.local.retained'])
    expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.local.corrupt'])
    expect(discard).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.local.discard'] }))
    expect(discard).toHaveBeenCalledTimes(1)
    rerender(shell(<LocalRecovery status="incompatible" onDiscard={discard}/>, 'dark', locale))
    expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.local.incompatible'])
    rerender(shell(<MatchSetup current onPlay={jest.fn()}/>, 'dark', locale))
    expect(screen.getByRole('heading', { name: catalog['ui.local.start'] })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: catalog['ui.home.play'] })).toBeEnabled()
})

test('warning uses the shared notice and preserves its semantic message', () => {
    render(shell(<LocalSaveWarning warning="saveWarning"/>))
    expect(screen.getByRole('alert')).toHaveClass('sk-next-notice')
    expect(screen.getByRole('alert')).toHaveTextContent(en['ui.local.saveWarning'])
})
