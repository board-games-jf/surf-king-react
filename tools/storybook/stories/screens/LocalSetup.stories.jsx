import React, { useEffect, useState } from 'react'
import { AppPreferencesContext } from '../../../../src/appPreferences'
import MatchSetup from '../../../../src/pages/LocalPage/MatchSetup'
import { LocalSetupFrame, LocalRecovery } from '../../../../src/pages/LocalPage/LocalSetupScreen'
import { useReviewTheme, useReviewMode } from '../../preview/ReviewTheme'
import { initializeHomeLocale } from '../../preview/homeLocale'

function Review({ recovery }) {
    const [theme, setTheme] = useReviewTheme()
    const { mode } = useReviewMode()
    const [locale, setLocale] = useState('en')
    const [ready, setReady] = useState(false)
    const [changing, setChanging] = useState(false)
    const [selection, setSelection] = useState(null)
    useEffect(() => { let active = true; initializeHomeLocale('en').then(() => { if (active) setReady(true) }); return () => { active = false } }, [])
    async function changeLocale(next) { setChanging(true); try { await initializeHomeLocale(next); setLocale(next) } finally { setChanging(false) } }
    if (!ready) return null
    const initialSetup = { ruleset: mode === 'classic' ? 'legacy' : mode === 'fixed' ? 'R1' : 'adaptive', positions: mode === 'draft' ? 'draft' : 'random' }
    return <AppPreferencesContext.Provider value={{ theme, setTheme, locale, changeLocale, changing }}><LocalSetupFrame>
        {recovery ? <LocalRecovery status={recovery} onDiscard={() => setSelection({ discardRequested: true })}/> : <MatchSetup key={mode} current initialSetup={initialSetup} onPlay={setSelection}/>}
        {selection && <output data-testid="local-setup-selection" hidden>{JSON.stringify(selection)}</output>}
    </LocalSetupFrame></AppPreferencesContext.Provider>
}

export default { title: 'Screens/Local/Match setup', component: Review,
    parameters: { layout: 'fullscreen', docs: { description: { component: 'The real local setup and recovery controls, using current coastal shell and preferences. Game mode supplies the initial selection; actual setup remains editable. Review callbacks capture the payload without starting a session or modifying local storage. Legacy retains the prior presentation for comparison.' } } } }
export const Configure = { name: 'Configure local match' }
export const CorruptSave = { name: 'Unreadable save', args: { recovery: 'corrupt' } }
export const IncompatibleSave = { name: 'Incompatible save', args: { recovery: 'incompatible' } }
