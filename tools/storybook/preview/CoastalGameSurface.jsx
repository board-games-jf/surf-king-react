import React, { useState } from 'react'
import { MatchPreferencesContext } from '../../../src/components/Board/MatchUtilities'
import LanguagePicker from './LanguagePicker'
import { initializeHomeLocale } from './homeLocale'
import { useReviewTheme } from './ReviewTheme'
import { SurfboardHudContext } from '../../../src/components/Board/PlayerControlDock'
import './coastalDirection.css'
import './coastalGameplay.css'
import './coastalHud.css'

// Theme scopes visual review only. Never key the child by theme.
export default function CoastalGameSurface({ children }) {
    const [theme, setTheme] = useReviewTheme()
    const [locale, setLocale] = useState('en')
    const [changing, setChanging] = useState(false)
    async function changeLocale(next) {
        setChanging(true)
        try {
            await initializeHomeLocale(next)
            setLocale(next)
        } finally { setChanging(false) }
    }
    const preferences = { theme, setTheme, locale,
        rulesPageHref: ({edition,theme,lang,format}) => './?path=/story/current-rules-page--full-page&globals=surfKingMode:'+edition+';surfKingTheme:'+theme+'&args=locale:'+lang+';format:'+format,
        languagePicker: label =>
        <LanguagePicker locale={locale} onChange={changeLocale} disabled={changing} label={label}/> }
    return <MatchPreferencesContext.Provider value={preferences}>
        <SurfboardHudContext.Provider value={true}><div className="sk-next-match" lang={locale} data-theme={theme}>{children}</div></SurfboardHudContext.Provider>
    </MatchPreferencesContext.Provider>
}
