import React, { useState } from 'react'
import { Action } from './CoastalComponents'
import { MAX_NICKNAME, normalizeNickname } from '../../../src/auth/onlineProfile'
import { isBot } from '../../../src/game/bots/controllers'
import PlayIcon from '@material-ui/icons/PlayArrow'
import OnlineMatchSetup from './OnlineMatchSetup'
import PrivateLobby from './PrivateLobby'
import { createLobbyScenario, applyLobbyScenario, sampleSetup } from '../fixtures/lobbyScenario'

// Presentation-only scenario: no Auth adapter, credentials, network or room commands.
export default function OnlineJourney({ initialIdentity = null, initialLobby, t, onGameAction }) {
    const [identity, setIdentity] = useState(initialIdentity)
    const [guestEntry, setGuestEntry] = useState(false)
    const [nickname, setNickname] = useState('')
    const [choice, setChoice] = useState(initialLobby ? 'lobby' : '')
    const [invite, setInvite] = useState('')
    const [submitted, setSubmitted] = useState(initialLobby ? { action: 'create', setup: sampleSetup } : null)
    const [lobby, setLobby] = useState(() => initialLobby ? createLobbyScenario({ scenario: initialLobby, nickname: initialLobby === 'member' ? 'Alex' : initialIdentity?.nickname }) : null)
    const [editing, setEditing] = useState(false)
    const [avatar, setAvatar] = useState('default')
    const [showExit, setShowExit] = useState(false)
    function reset() {
        setIdentity(null)
        setGuestEntry(false)
        setNickname('')
        setChoice('')
        setInvite('')
        setSubmitted(null)
        setLobby(null)
        setEditing(false)
        setAvatar('default')
        setShowExit(false)
    }
    function editProfile() {
        setNickname(identity.nickname)
        setAvatar(identity.avatar)
        setEditing(true)
    }
    if (!identity) return <div className="sk-next-auth-inline" aria-label={t("signin")}>
        <Action tone="secondary" onClick={() => {
            // Illustrates the return from a successful verified OAuth callback with usable profile defaults.
            // Production must complete the real callback and profile save before enabling play.
            setIdentity({ nickname: 'Alex', guest: false, avatar: 'google' })
            setGuestEntry(false)
        }}><span className="sk-next-google-mark" aria-hidden="true">G</span>{t("google")}</Action>
        {!guestEntry ? <Action onClick={() => setGuestEntry(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 14c3 0 3-4 6-4s3 4 6 4 3-4 6-4M3 19c3 0 3-4 6-4s3 4 6 4 3-4 6-4"/><path d="m9 5 3-2 3 2"/></svg>{t("guest")}<span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action> :
            <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                const name = normalizeNickname(nickname)
                if (name) { setIdentity({ nickname: name, guest: true, avatar: 'default' }); setGuestEntry(false) }
            }}>
                <label className="sk-next-field">{t("nickname")}<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)} placeholder={t("placeholder")} /></label>
                <small>{t("guestLimit")}</small>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>{t("playGuest")}</button>
                <Action tone="quiet" onClick={() => setGuestEntry(false)}>{t("cancel")}</Action>
            </form>}
    </div>
    return <div className="sk-next-auth-inline" aria-label={t("online")} data-game-action={submitted?.action}>
        <div className="sk-next-profile-heading"><span className="sk-next-profile-avatar" aria-hidden="true">{identity.nickname.slice(0,1).toUpperCase()}</span><div><h2>{t("welcome", { name: identity.nickname })}</h2><small>{t(identity.guest ? 'guestAccount' : 'googleAccount')}</small></div></div>
        {editing ? <form className="sk-next-auth-form" onSubmit={event => {
            event.preventDefault()
            const name = normalizeNickname(nickname)
            if (name) { setIdentity({ ...identity, nickname: name, avatar }); setEditing(false) }
        }}>
            <label className="sk-next-field">{t("nickname")}<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)}/></label>
            <fieldset className="sk-next-avatar-options"><legend>{t("avatar")}</legend>
                <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'default'} onChange={() => setAvatar('default')}/>{t("defaultAvatar")}</label>
                {!identity.guest && <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'google'} onChange={() => setAvatar('google')}/>{t("googlePhoto")}</label>}
            </fieldset>
            <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>{t("save")}</button>
            <Action tone="quiet" onClick={() => setEditing(false)}>{t("cancel")}</Action>
        </form> : <>
            {choice === 'play' ? <OnlineMatchSetup t={t} onBack={() => setChoice('')} onSubmit={setup => {
                const action = setup.controllers.slice(1).every(isBot) ? 'createSolo' : 'create'
                setSubmitted({ action, setup })
                onGameAction?.({ action, setup })
                if (action === 'create') { setLobby(createLobbyScenario({ setup, nickname: identity.nickname })); setChoice('lobby') }
            }}/> : choice === 'join' ? <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                if (invite.trim()) { setSubmitted({ action: 'join' }); onGameAction?.({ action: 'join', invite: invite.trim() }) }
            }}>
                <label className="sk-next-field">{t('invite')}<input value={invite} maxLength={400} onChange={event => setInvite(event.target.value)}/></label>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!invite.trim()}>{t('join')}</button>
                <Action tone="quiet" onClick={() => setChoice('')}>{t('cancel')}</Action>
            </form> : choice === 'lobby' && lobby ? <PrivateLobby room={lobby.room} invite={lobby.invite} connected={lobby.connected} t={t} onCommand={command => {
                onGameAction?.(command)
                if (command.action === 'leave') { setLobby(null); setSubmitted(null); setChoice('') }
                else if (command.action === 'startMatch') setSubmitted(previous => ({ ...previous, action: 'startMatch' }))
                else setLobby(previous => applyLobbyScenario(previous, command))
            }}/> : <div className="sk-next-play-options" role="group" aria-label={t("playOptions")}>
                {identity.hasMatch && <Action aria-pressed={choice === 'resume'} onClick={() => { setChoice('resume'); onGameAction?.({ action: 'resume' }) }}><span>{t('resume')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>}
                <Action tone={identity.hasMatch ? 'secondary' : 'primary'} onClick={() => { setSubmitted(null); setChoice('play') }}><PlayIcon aria-hidden="true"/><span>{t('play')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
                <Action tone="secondary" onClick={() => { setSubmitted(null); setChoice('join') }}><span>{t('joinGame')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
                <Action disabled>{t("quick")}</Action>
            </div>}
            {choice !== 'lobby' && <div className="sk-next-row sk-next-account-actions">
                <Action tone="quiet" onClick={editProfile}>{t("edit")}</Action>
                <Action tone="quiet" onClick={() => identity.guest ? setShowExit(true) : reset()}>{t("signout")}</Action>
            </div>}
            {showExit && <div className="sk-next-notice"><p>{t("guestExit")}</p><div className="sk-next-row"><Action tone="danger" onClick={reset}>{t("confirmExit")}</Action><Action tone="quiet" onClick={() => setShowExit(false)}>{t("cancel")}</Action></div></div>}
        </>}
    </div>
}

