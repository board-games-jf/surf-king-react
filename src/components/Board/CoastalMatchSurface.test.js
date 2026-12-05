import React, { useContext, useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import CoastalMatchSurface, { AppMatchSurface } from './CoastalMatchSurface'
import { AppPreferencesContext } from '../../appPreferences'
import { MatchPreferencesContext } from './MatchUtilities'
import { useSurfboardHud } from './PlayerControlDock'

function MatchProbe() {
    const preferences = useContext(MatchPreferencesContext)
    const current = useSurfboardHud()
    const [moves, setMoves] = useState(0)
    return <><output>{current ? 'current' : 'legacy'}:{moves}</output>
        <button onClick={() => setMoves(moves + 1)}>Move</button>
        <button onClick={() => preferences.setTheme('dark')}>Dark</button>
        {preferences.languagePicker('Language')}</>
}

function Harness() {
    const [theme, setTheme] = useState('light')
    const [locale, changeLocale] = useState('en')
    return <AppPreferencesContext.Provider value={{ theme, setTheme, locale, changeLocale }}>
        <AppMatchSurface embedded><MatchProbe/></AppMatchSurface>
    </AppPreferencesContext.Provider>
}

test('the application activates the approved match and preserves child state across preferences', () => {
    const { container } = render(<Harness/>)
    const root = container.querySelector('.sk-next-match')
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(root).toHaveAttribute('data-embedded', 'true')
    fireEvent.click(screen.getByText('Move'))
    fireEvent.click(screen.getByText('Dark'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'pt-PT' } })
    expect(container.querySelector('.sk-next-match')).toBe(root)
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(root).toHaveAttribute('lang', 'pt-PT')
    expect(screen.getByText('current:1')).toBeInTheDocument()
})

test('the review uses the same surface without embedded room sizing', () => {
    const { container } = render(<CoastalMatchSurface theme="dark" locale="fr"><span>Review</span></CoastalMatchSurface>)
    const root = container.querySelector('.sk-next-match')
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(root).toHaveAttribute('lang', 'fr')
    expect(root).not.toHaveAttribute('data-embedded')
})
