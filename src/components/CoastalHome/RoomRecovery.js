import React from 'react'
import { Action, Notice } from '../Board/CoastalPrimitives'

// Only the stable public room error codes reach localized presentation.
export function RoomErrorNotice({ t, code }) {
    return code ? <Notice role="alert">{t('roomError.' + code)}</Notice> : null
}

export default function RoomRecovery({ t, connected, loaded, busy, errorCode, onBack, onRefresh }) {
    return <section className="sk-next-auth-inline" aria-label={t('privateRoom')}>
        <h2>{t('privateRoom')}</h2>
        <RoomErrorNotice t={t} code={errorCode}/>
        <Notice role="status">{t(!connected ? (loaded ? 'reconnecting' : 'checkingRooms') : 'noActiveMatch')}</Notice>
        <Action disabled={busy} onClick={onRefresh}>{t('refreshRoom')}</Action>
        <Action tone="quiet" disabled={busy} onClick={onBack}>{t('backProfile')}</Action>
    </section>
}
