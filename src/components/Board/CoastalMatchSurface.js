import React, { useContext } from 'react'
import { AppPreferencesContext } from '../../appPreferences'
import { MatchPreferencesContext } from './MatchUtilities'
import LanguagePicker from './CoastalLanguagePicker'
import { SurfboardHudContext } from './PlayerControlDock'
import './CoastalTheme.css'
import './CoastalPrimitives.css'
import './CoastalGameplay.css'
import './CoastalHud.css'

// The current catalog and real sessions share this exact composition.
// Adapters supply only preferences; no session, viewer or command state is owned here.
export default function CoastalMatchSurface({ children, theme = 'light', setTheme, locale = 'en',
    changeLocale, changing = false, rulesPageHref, embedded = false }) {
    const preferences = { theme, setTheme, locale, rulesPageHref,
        languagePicker: changeLocale ? label => <LanguagePicker locale={locale}
            onChange={changeLocale} disabled={changing} label={label}/> : undefined }
    return <MatchPreferencesContext.Provider value={preferences}>
        <SurfboardHudContext.Provider value={true}>
            <div className="sk-next-match" lang={locale} data-theme={theme} data-embedded={embedded || undefined}>
                {children}
            </div>
        </SurfboardHudContext.Provider>
    </MatchPreferencesContext.Provider>
}

export function AppMatchSurface({ children, embedded = false }) {
    const preferences = useContext(AppPreferencesContext)
    return <CoastalMatchSurface {...preferences} embedded={embedded}>{children}</CoastalMatchSurface>
}
