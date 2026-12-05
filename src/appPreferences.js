import { createContext } from 'react'

export const AppPreferencesContext = createContext(null)
export const themeKey = 'surf-king:theme'
export const localeKey = 'surf-king:locale'

export function readPreference(key) {
    try { return window.localStorage.getItem(key) } catch { return null }
}

export function storePreference(key, value) {
    try { window.localStorage.setItem(key, value) } catch { /* Preferences never block play. */ }
}

export function preferredTheme() {
    return readPreference(themeKey) === 'dark' ? 'dark' : 'light'
}
