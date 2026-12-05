import React from 'react'
import { Action, TextField } from '../Board/CoastalPrimitives'
import { MAX_NICKNAME, normalizeNickname } from '../../auth/onlineProfile'

// Controlled entry shared by the real adapter and isolated scenarios.
export default function CoastalSignIn({ t, guestEntry, setGuestEntry, nickname, setNickname, busy = false, onGoogle, onGuest }) {
    return <div className="sk-next-auth-inline" aria-label={t("signin")}>
        <Action tone="secondary" disabled={busy} onClick={onGoogle}><span className="sk-next-google-mark" aria-hidden="true">G</span>{t("google")}</Action>
        {!guestEntry ? <Action disabled={busy} onClick={() => setGuestEntry(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 14c3 0 3-4 6-4s3 4 6 4 3-4 6-4M3 19c3 0 3-4 6-4s3 4 6 4 3-4 6-4"/><path d="m9 5 3-2 3 2"/></svg>{t("guest")}<span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action> :
            <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                const name = normalizeNickname(nickname)
                if (name && !busy) onGuest(name)
            }}>
                <TextField disabled={busy} label={t("nickname")} maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)} placeholder={t("placeholder")}/>
                <small>{t("guestLimit")}</small>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={busy || !normalizeNickname(nickname)}>{t("playGuest")}</button>
                <Action disabled={busy} tone="quiet" onClick={() => setGuestEntry(false)}>{t("cancel")}</Action>
            </form>}
    </div>
}
