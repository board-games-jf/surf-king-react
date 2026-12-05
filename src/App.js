import { useEffect, useRef, useState } from 'react'
import './App.css'
import initLocale, { normalizeLocale } from './initLocale'
import AppRoutes from './Routes'
import { LinearProgress } from './components/LinearProgress'
import { AppPreferencesContext, localeKey, preferredTheme, storePreference, themeKey } from './appPreferences'

function App() {
    const [theme, setThemeState] = useState(preferredTheme)
    const [locale, setLocale] = useState(null)
    const [changing, setChanging] = useState(false)
    const loading = useRef(false)

    useEffect(() => {
        let alive = true
        initLocale().catch(() => initLocale('en')).then(value => {
            if (alive) setLocale(value)
        }).catch(() => { /* Keep the existing loading state when no catalog can be loaded. */ })
        return () => { alive = false }
    }, [])

    function setTheme(next) {
        if (next !== 'light' && next !== 'dark') return
        setThemeState(next)
        storePreference(themeKey, next)
    }

    async function changeLocale(next) {
        const requested = normalizeLocale(next)
        if (!requested || requested === locale || loading.current) return
        loading.current = true
        setChanging(true)
        try {
            const value = await initLocale(requested)
            setLocale(value)
            storePreference(localeKey, value)
        } catch {
            // Keep the current catalog and preference when loading a new locale fails.
        } finally {
            loading.current = false
            setChanging(false)
        }
    }

    return locale === null ? <LinearProgress color="secondary" /> :
        <AppPreferencesContext.Provider value={{ theme, setTheme, locale, changeLocale, changing }}>
            <div className="App"><AppRoutes /></div>
        </AppPreferencesContext.Provider>
}

export default App
