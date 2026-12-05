import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Fab } from '../../components/Fab'
import cardBack from '../../assets/cards/r1/cardback.webp'
import '../LocalPage/MatchSetup.css'
import './OnlineEntry.css'
import PrivateRooms from './PrivateRooms'
import HomePage from '../HomePage'
import CoastalSignIn from '../../components/CoastalHome/CoastalSignIn'
import { ProfileHeading, ProfileEditor, PlayOptions, AccountActions, GuestExitNotice } from '../../components/CoastalHome/CoastalProfile'
import { Action, Notice } from '../../components/Board/CoastalPrimitives'

const guestLimit = 'A Guest can only resume while this browser retains its session. A nickname cannot recover a lost session.'

// The host supplies a configured Auth adapter and one-time callback. Private
// lobby actions are available only in the explicitly enabled development entry.
export default function OnlineEntry({ adapter, callback = {} }) {
    const [view, setView] = useState({ status: 'loading' })
    const [guestEntry, setGuestEntry] = useState(false)
    const [roomChoice, setRoomChoice] = useState(null)
    const [editingSubject, setEditingSubject] = useState(null)
    const [exitSubject, setExitSubject] = useState(null)
    const [discovery, setDiscovery] = useState(null)
    const location = useLocation()
    const navigate = useNavigate()
    const [nickname, setNickname] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const mounted = useRef(false)
    const inFlight = useRef(false)
    const initial = useRef(callback)
    const refreshQueued = useRef(false)

    async function run(action) {
        if (inFlight.current) return
        inFlight.current = true
        setBusy(true)
        setError('')
        try {
            const result = await action()
            if (mounted.current && result) setView(previous =>
                result.status === 'ready' && !result.message && previous.status === 'ready' &&
                result.identity.subject === previous.identity.subject && previous.message
                    ? { ...result, message: previous.message }
                    : result)
            return mounted.current ? result : null
        } catch {
            if (mounted.current) {
                setView({ status: 'error' })
                setError('Authentication could not be verified. Retry the session check; no replacement account will be created automatically.')
            }
        } finally {
            inFlight.current = false
            if (mounted.current) setBusy(false)
        }
    }

    useEffect(() => {
        mounted.current = true
        let timeout
        let active = true
        const check = () => {
            if (!active || refreshQueued.current) return
            refreshQueued.current = true
            timeout = setTimeout(() => {
                refreshQueued.current = false
                if (!active) return
                if (inFlight.current) { check(); return }
                run(() => adapter.restore())
            }, 100)
        }
        // Handle callback exactly once, before observing provider events.
        const first = initial.current
        initial.current = {}
        run(() => adapter.restore(first))
        const unsubscribe = adapter.subscribe(check)
        return () => {
            active = false
            mounted.current = false
            clearTimeout(timeout)
            refreshQueued.current = false
            unsubscribe()
        }
        // Adapter is stable for the mounted entry. Auth callbacks schedule work outside the SDK lock.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [adapter])

    const identity = view.identity
    const ready = view.status === 'ready'
    const profileSaved = ready && identity.profile.saved
    const disabled = busy || !ready
    const rawInvite = new URLSearchParams(location.search).get('invite') || ''
    const initialInvite = /^[A-Za-z0-9_-]{43}$/.test(rawInvite) ? rawInvite : ''
    const roomsAvailable = adapter.roomsAvailable === true
    const subject = profileSaved ? identity.subject : null
    const roomMode = roomChoice?.subject === subject ? roomChoice.mode : false
    const selectRoomMode = mode => setRoomChoice({ subject, mode })
    const knownDiscovery = discovery?.subject === subject ? discovery : null
    const showResume = !roomsAvailable || !knownDiscovery || knownDiscovery.hasMatch
    // Discover only an existing unfinished match. Never replace a deliberate
    // choice, incoming invitation, or explicit return to the profile.
    useEffect(() => {
        if (!subject || !roomsAvailable || initialInvite || roomChoice?.subject === subject) return
        let active = true
        Promise.resolve().then(() => adapter.roomRequest(subject, { action: 'mine' })).then(result => {
            if (active) setDiscovery({ subject, hasMatch: Boolean(result.room?.match || result.room?.rematchLobby) })
            if (active && result.room?.match && result.room.canLeave === false) {
                setRoomChoice(previous => previous?.subject === subject ? previous : { subject, mode: 'resume' })
            }
        }).catch(() => {
            // Discovery is optional; explicit Resume remains available and
            // reports connection errors through the normal room UI.
        })
        return () => { active = false }
    }, [adapter, subject, roomsAvailable, initialInvite, roomChoice])
    if (profileSaved && roomsAvailable && (roomMode || initialInvite)) return <PrivateRooms key={identity.subject}
        adapter={adapter} subject={identity.subject} initialInvite={initialInvite} unified={!initialInvite && roomMode === 'play'} joinOnly={Boolean(initialInvite) || roomMode === 'join'} resumeOnly={!initialInvite && roomMode === 'resume'}
        onBack={() => { selectRoomMode(false); setDiscovery(null); navigate(location.pathname, { replace: true }) }}/>
    if (view.status === 'signed-out' || view.status === 'loading') return <HomePage>{t => <>
        {error && <p role="alert">{error}</p>}
        {view.message && <p role="status">{view.message}</p>}
        {view.status === 'loading' ? <p role="status">{t('checkingSession')}</p> :
            <CoastalSignIn t={t} guestEntry={guestEntry} setGuestEntry={setGuestEntry}
                nickname={nickname} setNickname={setNickname} busy={busy}
                onGoogle={() => run(() => adapter.google())} onGuest={name => run(() => adapter.guest(name))}/>}
    </>}</HomePage>
    if (ready) return <HomePage>{t => <div className="sk-next-auth-inline" aria-label={t('online')}>
        {error && <Notice role="alert">{error}</Notice>}
        {view.message && <Notice role="status">{view.message}</Notice>}
        <ProfileHeading t={t} profile={identity.profile} guest={identity.isGuest}/>
        {(!profileSaved || editingSubject === identity.subject) ? <ProfileEditor
            key={identity.subject + ':' + identity.profile.nickname + ':' + identity.profile.avatar + ':' + identity.profile.saved}
            t={t} profile={identity.profile} allowGoogle={Boolean(identity.profile.photo)} busy={busy}
            onSave={async profile => {
                const result = await run(() => adapter.saveProfile(identity.subject, profile))
                if (result?.status === 'ready' && result.identity.subject === identity.subject && result.identity.profile.saved) setEditingSubject(null)
            }} onCancel={profileSaved ? () => setEditingSubject(null) : undefined}/>
            : <>
                {!roomsAvailable && <Notice role="status">{t('roomsUnavailable')}</Notice>}
                <PlayOptions t={t} showResume={showResume} resumePrimary={Boolean(knownDiscovery?.hasMatch)} disabled={disabled || !roomsAvailable}
                    onPlay={() => selectRoomMode('play')} onJoin={() => selectRoomMode('join')} onResume={() => selectRoomMode('resume')}/>
            </>}
        <AccountActions t={t} busy={busy}
            onEdit={profileSaved && editingSubject !== identity.subject ? () => setEditingSubject(identity.subject) : undefined}
            onSignOut={() => {
                if (identity.isGuest) setExitSubject(identity.subject)
                else run(() => adapter.signOut(identity.subject))
            }}>
            {identity.isGuest && adapter.allowLinking && profileSaved && <Action tone="quiet" disabled={busy} onClick={() => {
                if (window.confirm(t('confirmLink'))) run(() => adapter.linkGoogle(identity.subject))
            }}>{t('linkGoogle')}</Action>}
            <Action tone="quiet" disabled={busy} onClick={() => run(() => adapter.refresh())}>{t('refreshSession')}</Action>
        </AccountActions>
        {exitSubject === identity.subject && <GuestExitNotice t={t} busy={busy}
            onConfirm={async () => { const result = await run(() => adapter.signOut(identity.subject)); if (result?.status === 'signed-out') setExitSubject(null) }}
            onCancel={() => setExitSubject(null)}/>}
    </div>}</HomePage>
    return <main className="sk-match-setup sk-online-entry">
        <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>
        <header className="sk-setup-brand"><img src={cardBack} alt="Surf King" className="sk-setup-logo"/><h1>Play Online</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Online identity">
                {error && <p role="alert">{error}</p>}
                {view.message && <p role="status">{view.message}</p>}
                {view.status === 'loading' && <p role="status">Checking your session…</p>}
                {view.status === 'login-pending' && <Fab size="medium" variant="extended" disabled={busy} onClick={() => {
                    if (window.confirm('Confirm the earlier consent page is closed before cancelling.')) run(() => adapter.cancelGoogle())
                }}>Cancel sign-in</Fab>}
                {view.status === 'link-pending' && <Fab size="medium" variant="extended" disabled={busy} onClick={() => {
                    if (window.confirm('Confirm the earlier consent page is closed before cancelling.')) run(() => adapter.cancelLink())
                }}>Check cancelled linking</Fab>}
                {['error', 'blocked', 'link-pending', 'login-pending'].includes(view.status) &&
                    <Fab size="medium" variant="extended" disabled={busy} onClick={() => run(() => adapter.restore())}>Check session</Fab>}
            </section>
            <section className="sk-setup-panel sk-setup-summary" aria-label="Identity information">
                <h2>Your account</h2>
                <p>Choose the nickname and avatar other players will see.</p>
                <p>{guestLimit}</p>
                <p>Local play does not require an account.</p>
                {identity && <p>Signed in as {identity.isGuest ? 'Guest' : 'Google account'}.</p>}
            </section>
        </div>
        <footer className="sk-setup-footer">
            <div><strong>Online profile</strong><small>{roomsAvailable ? 'Private online play' : 'Multiplayer coming soon.'}</small></div>
            <Fab size="medium" variant="extended" component={Link} to="/">Back</Fab>
        </footer>
    </main>
}
