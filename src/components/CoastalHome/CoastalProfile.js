import React, { useState } from 'react'
import { Action, TextField, Notice } from '../Board/CoastalPrimitives'
import { MAX_NICKNAME, normalizeNickname } from '../../auth/onlineProfile'
import PlayIcon from '@material-ui/icons/PlayArrow'

export function ProfileHeading({ t, profile, guest }) {
    const [failedPhoto, setFailedPhoto] = useState(null)
    const photo = profile.avatar === 'google' && profile.photo && failedPhoto !== profile.photo
    return <div className="sk-next-profile-heading">
        <span className="sk-next-profile-avatar">
            {photo ? <img src={profile.photo} alt={t('profileAvatar')} referrerPolicy="no-referrer"
                onError={() => setFailedPhoto(profile.photo)}/> : <span aria-hidden="true">{profile.nickname.slice(0,1).toUpperCase()}</span>}
        </span>
        <div><h2>{t('welcome', { name: profile.nickname })}</h2><small>{t(guest ? 'guestAccount' : 'googleAccount')}</small></div>
    </div>
}

export function ProfileEditor({ t, profile, allowGoogle, busy = false, onSave, onCancel }) {
    const [nickname, setNickname] = useState(profile.nickname)
    const [avatar, setAvatar] = useState(profile.avatar)
    return <form className="sk-next-auth-form" onSubmit={event => {
        event.preventDefault()
        const name = normalizeNickname(nickname)
        if (name && !busy) onSave({ nickname: name, avatar })
    }}>
        <TextField label={t('nickname')} maxLength={MAX_NICKNAME} value={nickname} disabled={busy} onChange={event => setNickname(event.target.value)}/>
        <fieldset className="sk-next-avatar-options" disabled={busy}><legend>{t('avatar')}</legend>
            <label><input type="radio" name="sk-profile-avatar" checked={avatar === 'default'} onChange={() => setAvatar('default')}/>{t('defaultAvatar')}</label>
            {allowGoogle && <label><input type="radio" name="sk-profile-avatar" checked={avatar === 'google'} onChange={() => setAvatar('google')}/>{t('googlePhoto')}</label>}
        </fieldset>
        <Action type="submit" disabled={busy || !normalizeNickname(nickname)}>{t('save')}</Action>
        {onCancel && <Action tone="quiet" disabled={busy} onClick={onCancel}>{t('cancel')}</Action>}
    </form>
}

export function PlayOptions({ t, showResume, resumePrimary = showResume, choice, disabled = false, onPlay, onJoin, onResume }) {
    return <div className="sk-next-play-options" role="group" aria-label={t('playOptions')}>
        {showResume && <Action disabled={disabled} tone={resumePrimary ? 'primary' : 'secondary'} aria-pressed={choice === 'resume'} onClick={onResume}><span>{t('resume')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>}
        <Action disabled={disabled} tone={resumePrimary ? 'secondary' : 'primary'} onClick={onPlay}><PlayIcon aria-hidden="true"/><span>{t('play')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
        <Action disabled={disabled} tone="secondary" onClick={onJoin}><span>{t('joinGame')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
        <Action disabled>{t('quick')}</Action>
    </div>
}

export function AccountActions({ t, busy = false, onEdit, onSignOut, children }) {
    return <div className="sk-next-row sk-next-account-actions">
        {onEdit && <Action disabled={busy} tone="quiet" onClick={onEdit}>{t('edit')}</Action>}
        <Action disabled={busy} tone="quiet" onClick={onSignOut}>{t('signout')}</Action>
        {children}
    </div>
}

export function GuestExitNotice({ t, busy = false, onConfirm, onCancel }) {
    return <Notice><p>{t('guestExit')}</p><div className="sk-next-row"><Action disabled={busy} tone="danger" onClick={onConfirm}>{t('confirmExit')}</Action><Action disabled={busy} tone="quiet" onClick={onCancel}>{t('cancel')}</Action></div></Notice>
}

export function JoinForm({ t, invite, onChange, onJoin, onBack, canJoin, disabled = false, backDisabled = false }) {
    return <form className="sk-next-auth-form" onSubmit={event => {
        event.preventDefault()
        if (!disabled && canJoin) onJoin()
    }}>
        <TextField label={t('invite')} value={invite} maxLength={400} autoComplete="off" disabled={disabled} onChange={event => onChange(event.target.value)}/>
        <Action type="submit" disabled={disabled || !canJoin}>{t('join')}</Action>
        <Action tone="quiet" disabled={backDisabled} onClick={onBack}>{t('cancel')}</Action>
    </form>
}
