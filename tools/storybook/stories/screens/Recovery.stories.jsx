import React, { useEffect, useState } from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AppPreferencesContext } from '../../../../src/appPreferences'
import ErrorPage from '../../../../src/pages/Error'
import HomePage from '../../../../src/pages/HomePage'
import IdentityRecovery from '../../../../src/components/CoastalHome/IdentityRecovery'
import RoomRecovery from '../../../../src/components/CoastalHome/RoomRecovery'
import { useReviewTheme } from '../../preview/ReviewTheme'
import { initializeHomeLocale, homeText } from '../../preview/homeLocale'

const messages = { blocked: 'Original Guest identity could not be verified. Do not retry or create another account.',
    error: 'Authentication could not be verified. Retry the session check; no replacement account will be created automatically.',
    'login-pending': 'Complete Google consent or close it before cancelling.',
    'link-pending': 'Linking has not been confirmed. Close any outstanding consent page before cancelling.' }

function Review({ status, busy = false, roomState }) {
    const [theme, setTheme] = useReviewTheme()
    const [locale, setLocale] = useState('en')
    const [ready, setReady] = useState(false)
    const [changing, setChanging] = useState(false)
    const [action, setAction] = useState('')
    useEffect(() => { let active = true; initializeHomeLocale('en').then(() => { if (active) setReady(true) }); return () => { active = false } }, [])
    async function changeLocale(next) { setChanging(true); try { await initializeHomeLocale(next); setLocale(next) } finally { setChanging(false) } }
    if (!ready) return null
    return <AppPreferencesContext.Provider value={{ theme, setTheme, locale, changeLocale, changing }}>
        <MemoryRouter initialEntries={['/unavailable']}>
            {roomState ? <HomePage development={false}>{t => <>
                <RoomRecovery t={t} loaded={roomState !== 'checking'} connected={roomState === 'empty'}
                    busy={roomState === 'checking'} errorCode={roomState === 'disconnected' ? 'TEMPORARY_UNAVAILABLE' : ''}
                    onRefresh={() => setAction('refresh')} onBack={() => setAction('back')}/>
                <output hidden data-testid="recovery-action">{action}</output>
            </>}</HomePage> : status ? <HomePage development={false}>{t => <>
                <IdentityRecovery t={t} status={status} busy={busy} message={status !== 'error' ? messages[status] : undefined}
                    error={status === 'error' ? messages[status] : undefined} onCheck={() => setAction('check')}
                    onCancel={() => setAction('cancel')} onBack={() => setAction('back')}/>
                <output hidden data-testid="recovery-action">{action}</output>
            </>}</HomePage> : <Routes>
                <Route path="/" element={<HomePage development={false}>{homeText('online')}</HomePage>}/>
                <Route path="*" element={<ErrorPage/>}/>
            </Routes>}
        </MemoryRouter>
    </AppPreferencesContext.Provider>
}
export default { title: 'Screens/Recovery', component: Review,
    parameters: { layout: 'fullscreen', docs: { description: { component: 'The production unmatched-route screen, identity and private-room recovery content within the actual Home frame. Review actions are inert callbacks; no authentication provider, room service or session is contacted.' } } } }
export const NotFound = { name: 'Page not found' }
export const Blocked = { name: 'Identity blocked', args: { status: 'blocked' } }
export const Failed = { name: 'Verification failed', args: { status: 'error' } }
export const LoginPending = { name: 'Sign-in pending', args: { status: 'login-pending' } }
export const LinkPending = { name: 'Linking pending', args: { status: 'link-pending' } }
export const Busy = { name: 'Checking session', args: { status: 'blocked', busy: true } }

export const RoomChecking = { name: 'Checking private rooms', args: { roomState: 'checking' } }
export const RoomDisconnected = { name: 'Room connection unavailable', args: { roomState: 'disconnected' } }
export const RoomEmpty = { name: 'No active private match', args: { roomState: 'empty' } }
