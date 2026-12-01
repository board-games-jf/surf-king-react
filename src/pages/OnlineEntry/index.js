import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import TextField from '@mui/material/TextField'
import { Fab } from '../../components/Fab'
import IconBot from '../../components/Icons/Bot'
import IconPeople from '../../components/Icons/People'
import IconOnline from '../../components/Icons/Online'
import cardBack from '../../assets/cards/r1/cardback.webp'
import '../LocalPage/MatchSetup.css'
import './OnlineEntry.css'

const guestLimit =
    'A Guest can only resume while this browser retains its session. A nickname cannot recover a lost session.'

function Choice({ title, detail, Icon, onClick, disabled }) {
    return (
        <button type="button" disabled={disabled} onClick={onClick}>
            <strong>
                {Icon && <Icon aria-hidden="true" />}
                {title}
            </strong>
            <span>{detail}</span>
        </button>
    )
}

function Avatar({ profile }) {
    const [failedPhoto, setFailedPhoto] = useState(null)
    return (
        <div className="sk-online-avatar">
            {profile.avatar === 'google' && profile.photo && failedPhoto !== profile.photo ? (
                <img
                    src={profile.photo}
                    alt="Your profile avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedPhoto(profile.photo)}
                />
            ) : (
                <IconPeople aria-label="Default profile avatar" />
            )}
        </div>
    )
}

function ProfileEditor({ identity, busy, onSave }) {
    const { profile } = identity
    const [nickname, setNickname] = useState(profile.nickname)
    const [avatar, setAvatar] = useState(profile.avatar)
    const dirty = nickname !== profile.nickname || avatar !== profile.avatar
    return (
        <form
            className="sk-online-profile"
            onSubmit={(event) => {
                event.preventDefault()
                onSave({ nickname, avatar })
            }}
        >
            <Avatar profile={{ ...profile, avatar }} />
            <TextField
                fullWidth
                size="small"
                label="Nickname"
                value={nickname}
                inputProps={{ maxLength: 40 }}
                disabled={busy}
                onChange={(event) => setNickname(event.target.value)}
                helperText="Display name only. It does not own your seat."
            />
            <fieldset disabled={busy}>
                <legend>Avatar</legend>
                <label>
                    <input
                        type="radio"
                        name="avatar"
                        checked={avatar === 'default'}
                        onChange={() => setAvatar('default')}
                    />
                    Default
                </label>
                {profile.photo && (
                    <label>
                        <input
                            type="radio"
                            name="avatar"
                            checked={avatar === 'google'}
                            onChange={() => setAvatar('google')}
                        />
                        Google photo
                    </label>
                )}
            </fieldset>
            <Fab
                variant="extended"
                size="medium"
                type="submit"
                disabled={busy || !nickname.trim() || (!dirty && profile.saved)}
            >
                Save profile
            </Fab>
        </form>
    )
}

// Auth-only app entry; the host supplies a configured SDK adapter and a one-time callback.
// No local or online match command is reachable from this component.
export default function OnlineEntry({ adapter, callback = {} }) {
    const [view, setView] = useState({ status: 'loading' })
    const [guestEntry, setGuestEntry] = useState(false)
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
            if (mounted.current && result)
                setView((previous) =>
                    result.status === 'ready' &&
                    !result.message &&
                    previous.status === 'ready' &&
                    result.identity.subject === previous.identity.subject &&
                    previous.message
                        ? { ...result, message: previous.message }
                        : result
                )
        } catch {
            if (mounted.current) {
                setView({ status: 'error' })
                setError(
                    'Authentication could not be verified. Retry the session check; no replacement account will be created automatically.'
                )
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
                if (inFlight.current) {
                    check()
                    return
                }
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
    return (
        <main className="sk-match-setup sk-online-entry">
            <div className="sk-setup-scenery" aria-hidden="true">
                <div className="sk-setup-sun" />
                <div className="sk-setup-wave" />
                <div className="sk-setup-palm" />
            </div>
            <header className="sk-setup-brand">
                <img src={cardBack} alt="Surf King" className="sk-setup-logo" />
                <h1>Play Online</h1>
            </header>
            <div className="sk-setup-layout">
                <section className="sk-setup-panel sk-setup-options" aria-label="Online identity">
                    {error && <p role="alert">{error}</p>}
                    {view.message && <p role="status">{view.message}</p>}
                    {view.status === 'loading' && <p role="status">Checking your session…</p>}
                    {view.status === 'signed-out' && (
                        <>
                            <h2>{guestEntry ? 'Choose your nickname' : 'Choose how to sign in'}</h2>
                            {guestEntry ? (
                                <form
                                    className="sk-online-profile"
                                    onSubmit={(event) => {
                                        event.preventDefault()
                                        run(() => adapter.guest(nickname))
                                    }}
                                >
                                    <TextField
                                        fullWidth
                                        label="Nickname"
                                        size="small"
                                        value={nickname}
                                        disabled={busy}
                                        inputProps={{ maxLength: 40 }}
                                        onChange={(event) => setNickname(event.target.value)}
                                    />
                                    <p>{guestLimit}</p>
                                    <Fab
                                        type="submit"
                                        variant="extended"
                                        size="medium"
                                        disabled={busy || !nickname.trim()}
                                    >
                                        Play as Guest
                                    </Fab>
                                    <button type="button" disabled={busy} onClick={() => setGuestEntry(false)}>
                                        Back to sign-in options
                                    </button>
                                </form>
                            ) : (
                                <div className="sk-setup-positions" role="group" aria-label="Sign-in options">
                                    <Choice
                                        title="Sign in with Google"
                                        detail="Use your Google name and photo to start."
                                        disabled={busy}
                                        onClick={() => run(() => adapter.google())}
                                    />
                                    <Choice
                                        title="Continue as Guest"
                                        detail="Choose a nickname and use this browser."
                                        disabled={busy}
                                        onClick={() => setGuestEntry(true)}
                                    />
                                </div>
                            )}
                        </>
                    )}
                    {ready && (
                        <>
                            <h2>{identity.isGuest ? 'Guest profile' : 'Your profile'}</h2>
                            <ProfileEditor
                                key={
                                    identity.subject +
                                    ':' +
                                    identity.profile.nickname +
                                    ':' +
                                    identity.profile.avatar +
                                    ':' +
                                    identity.profile.saved
                                }
                                identity={identity}
                                busy={busy}
                                onSave={(profile) => run(() => adapter.saveProfile(identity.subject, profile))}
                            />
                            {profileSaved && (
                                <>
                                    <h2>Choose how to play</h2>
                                    <div className="sk-setup-positions" role="group" aria-label="Online play options">
                                        <Choice
                                            title="Play with Friends"
                                            detail="Private rooms — not connected yet."
                                            Icon={IconPeople}
                                            disabled
                                        />
                                        <Choice
                                            title="Play vs Bots"
                                            detail="Online matches — not connected yet."
                                            Icon={IconBot}
                                            disabled
                                        />
                                        <Choice
                                            title="Resume Game"
                                            detail="Match recovery is not available yet."
                                            disabled
                                        />
                                        <Choice
                                            title="Quick Play · Coming Soon"
                                            detail="Automatic matchmaking is deferred."
                                            Icon={IconOnline}
                                            disabled
                                        />
                                    </div>
                                </>
                            )}
                            {identity.isGuest && adapter.allowLinking && profileSaved && (
                                <Fab
                                    size="medium"
                                    variant="extended"
                                    disabled={disabled}
                                    onClick={() => {
                                        if (
                                            window.confirm(
                                                'Link this development Guest to a Google account you control?'
                                            )
                                        )
                                            run(() => adapter.linkGoogle(identity.subject))
                                    }}
                                >
                                    Link Google
                                </Fab>
                            )}
                            <div className="sk-online-actions">
                                <Fab
                                    size="medium"
                                    variant="extended"
                                    disabled={disabled}
                                    onClick={() => run(() => adapter.refresh())}
                                >
                                    Refresh session
                                </Fab>
                                <Fab
                                    size="medium"
                                    variant="extended"
                                    disabled={disabled}
                                    onClick={() => {
                                        if (
                                            !identity.isGuest ||
                                            window.confirm(
                                                'Signing out of this Guest may permanently lose access to the identity. Continue?'
                                            )
                                        )
                                            run(() => adapter.signOut(identity.subject))
                                    }}
                                >
                                    Sign out
                                </Fab>
                            </div>
                        </>
                    )}
                    {view.status === 'login-pending' && (
                        <Fab
                            size="medium"
                            variant="extended"
                            disabled={busy}
                            onClick={() => {
                                if (window.confirm('Confirm the earlier consent page is closed before cancelling.'))
                                    run(() => adapter.cancelGoogle())
                            }}
                        >
                            Cancel sign-in
                        </Fab>
                    )}
                    {view.status === 'link-pending' && (
                        <Fab
                            size="medium"
                            variant="extended"
                            disabled={busy}
                            onClick={() => {
                                if (window.confirm('Confirm the earlier consent page is closed before cancelling.'))
                                    run(() => adapter.cancelLink())
                            }}
                        >
                            Check cancelled linking
                        </Fab>
                    )}
                    {['error', 'blocked', 'link-pending', 'login-pending'].includes(view.status) && (
                        <Fab
                            size="medium"
                            variant="extended"
                            disabled={busy}
                            onClick={() => run(() => adapter.restore())}
                        >
                            Check session
                        </Fab>
                    )}
                </section>
                <section className="sk-setup-panel sk-setup-summary" aria-label="Identity information">
                    <h2>Your identity</h2>
                    <p>Nickname and avatar are cosmetic. Identity is verified separately.</p>
                    <p>{guestLimit}</p>
                    <p>Local play does not require an account.</p>
                    {identity && <p>Signed in as {identity.isGuest ? 'Guest' : 'Google account'}.</p>}
                    {identity && adapter.allowLinking && (
                        <small className="sk-online-subject">Development identity: {identity.subject}</small>
                    )}
                </section>
            </div>
            <footer className="sk-setup-footer">
                <div>
                    <strong>Online identity preview</strong>
                    <small>Multiplayer rooms are not connected.</small>
                </div>
                <Fab size="medium" variant="extended" component={Link} to="/">
                    Back
                </Fab>
            </footer>
        </main>
    )
}
