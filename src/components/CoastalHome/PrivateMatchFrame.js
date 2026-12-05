import React from 'react'
import { Action, Notice } from '../Board/CoastalPrimitives'
import { RoomErrorNotice } from './RoomRecovery'
import { isBot } from '../../game/bots/controllers'
import './PrivateMatchFrame.css'

// Presentation only. All identity, capabilities and commands come from the room adapter.
export default function PrivateMatchFrame({ t, viewerSeat, currentPlayer, controller, botStatus,
    connected, busy, errorCode, waitingRematch, onBack, onAbandon, onLeave, onRefresh, children }) {
    const locked = !connected || busy
    return <div className="sk-live-private-match">
        <header className="sk-online-match-status">
            <h1>{t('privateMatch')}</h1>
            <p>{t('matchViewer', { number: viewerSeat + 1 })} · {currentPlayer === viewerSeat ? t('matchYourTurn') : t('matchWaitingTurn', { number: currentPlayer + 1 })}</p>
            {!connected && <Notice role="status">{t('reconnecting')}</Notice>}
            <RoomErrorNotice t={t} code={errorCode}/>
            {botStatus === 'paused' && <Notice role="alert">{t('matchBotPaused')}</Notice>}
            {botStatus === 'thinking' && <Notice role="status">{t('matchBotPlaying', { controller: t(isBot(controller) ? controller : 'human') })}</Notice>}
        </header>
        <div className="sk-online-match-body">
            {children || <section className="sk-next-panel sk-online-match-unavailable" role="status">
                <h2>{t('matchUnavailable')}</h2>
                <p>{t('matchReconnectView')}</p>
            </section>}
        </div>
        <footer className="sk-online-match-navigation">
            <Action tone="quiet" disabled={busy} onClick={onBack}>{t('backProfile')}</Action>
            {onAbandon && <Action tone="danger" disabled={locked} onClick={onAbandon}>{t('abandonMatch')}</Action>}
            {onLeave && <Action tone="secondary" disabled={locked} onClick={onLeave}>{t('leaveRoom')}</Action>}
            {waitingRematch && <small>{t('matchWaitingRematch')}</small>}
            <Action tone="secondary" disabled={busy} onClick={onRefresh}>{t('refreshMatch')}</Action>
        </footer>
    </div>
}
