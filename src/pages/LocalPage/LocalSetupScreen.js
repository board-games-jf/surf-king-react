import React, { useContext } from 'react'
import { AppPreferencesContext } from '../../appPreferences'
import { Shell } from '../../components/CoastalHome/CoastalShell'
import { Action, Notice } from '../../components/Board/CoastalPrimitives'
import { localHomeText, setupText } from './setupText'
import './LocalSetupScreen.css'

export function LocalSetupFrame({ children }) {
    const preferences = useContext(AppPreferencesContext)
    return <div className="sk-local-setup-frame"><Shell t={localHomeText} theme={preferences?.theme || 'light'}
        setTheme={preferences?.setTheme} locale={preferences?.locale || 'en'}
        onLocaleChange={preferences?.changeLocale} changingLocale={preferences?.changing}>{children}</Shell></div>
}

export function LocalRecovery({ status, onDiscard }) {
    return <main className="sk-local-recovery sk-next-content">
        <section className="sk-next-panel">
            <h1>{setupText('recovery')}</h1>
            <Notice as="p" role="alert">{setupText(status === 'incompatible' ? 'incompatible' : 'corrupt')} {setupText('retained')}</Notice>
            <Action tone="danger" onClick={onDiscard}>{setupText('discard')}</Action>
        </section>
    </main>
}

export function LocalSaveWarning({ warning }) {
    return warning ? <Notice className="sk-next-notice sk-local-save-warning sk-local-save-warning--coastal" role="alert">{setupText(warning)}</Notice> : null
}
