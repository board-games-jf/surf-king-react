import React, { useState } from 'react'
import CoastalSignIn from '../../../src/components/CoastalHome/CoastalSignIn'
import { Action, TextField } from '../../../src/components/Board/CoastalPrimitives'
import { isBot } from '../../../src/game/bots/controllers'
import { ProfileHeading, ProfileEditor, PlayOptions, AccountActions, GuestExitNotice } from '../../../src/components/CoastalHome/CoastalProfile'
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
        setShowExit(false)
    }
    function editProfile() {
        setEditing(true)
    }
    if (!identity) return <CoastalSignIn t={t} guestEntry={guestEntry} setGuestEntry={setGuestEntry}
        nickname={nickname} setNickname={setNickname}
        onGoogle={() => { setIdentity({ nickname: 'Alex', guest: false, avatar: 'google' }); setGuestEntry(false) }}
        onGuest={name => { setIdentity({ nickname: name, guest: true, avatar: 'default' }); setGuestEntry(false) }}/>
    return <div className="sk-next-auth-inline" aria-label={t("online")} data-game-action={submitted?.action}>
        <ProfileHeading t={t} profile={identity} guest={identity.guest}/>
        {editing ? <ProfileEditor t={t} profile={identity} allowGoogle={!identity.guest}
            onSave={profile => { setIdentity({ ...identity, ...profile }); setEditing(false) }} onCancel={() => setEditing(false)}/> : <>
            {choice === 'play' ? <OnlineMatchSetup t={t} onBack={() => setChoice('')} onSubmit={setup => {
                const action = setup.controllers.slice(1).every(isBot) ? 'createSolo' : 'create'
                setSubmitted({ action, setup })
                onGameAction?.({ action, setup })
                if (action === 'create') { setLobby(createLobbyScenario({ setup, nickname: identity.nickname })); setChoice('lobby') }
            }}/> : choice === 'join' ? <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                if (invite.trim()) { setSubmitted({ action: 'join' }); onGameAction?.({ action: 'join', invite: invite.trim() }) }
            }}>
                <TextField label={t('invite')} value={invite} maxLength={400} onChange={event => setInvite(event.target.value)}/>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!invite.trim()}>{t('join')}</button>
                <Action tone="quiet" onClick={() => setChoice('')}>{t('cancel')}</Action>
            </form> : choice === 'lobby' && lobby ? <PrivateLobby room={lobby.room} invite={lobby.invite} connected={lobby.connected} t={t} onCommand={command => {
                onGameAction?.(command)
                if (command.action === 'leave') { setLobby(null); setSubmitted(null); setChoice('') }
                else if (command.action === 'startMatch') setSubmitted(previous => ({ ...previous, action: 'startMatch' }))
                else setLobby(previous => applyLobbyScenario(previous, command))
            }}/> : <PlayOptions t={t} showResume={identity.hasMatch} choice={choice}
                onResume={() => { setChoice('resume'); onGameAction?.({ action: 'resume' }) }}
                onPlay={() => { setSubmitted(null); setChoice('play') }}
                onJoin={() => { setSubmitted(null); setChoice('join') }}/>}
            {choice !== 'lobby' && <AccountActions t={t} onEdit={editProfile} onSignOut={() => identity.guest ? setShowExit(true) : reset()}/>}
            {showExit && <GuestExitNotice t={t} onConfirm={reset} onCancel={() => setShowExit(false)}/>}
        </>}
    </div>
}

