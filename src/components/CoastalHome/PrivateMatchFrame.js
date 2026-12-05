import React from 'react'
import { Action, Notice } from '../Board/CoastalPrimitives'
import { MatchChromeContext } from '../Board/MatchUtilities'
import { RoomErrorNotice } from './RoomRecovery'
import { isBot } from '../../game/bots/controllers'
import './PrivateMatchFrame.css'

// Presentation only. Identity, capabilities and commands come from the room adapter.
export default function PrivateMatchFrame({ t, viewerSeat, currentPlayer, controller, botStatus,
    connected, busy, errorCode, waitingRematch, onBack, onAbandon, onLeave, onRefresh, children }) {
    const locked = !connected || busy
    const identity = <p>{t('matchViewer', { number: viewerSeat + 1 })} · {currentPlayer === viewerSeat ? t('matchYourTurn') : t('matchWaitingTurn', { number: currentPlayer + 1 })}</p>
    const thinking = botStatus === 'thinking' && <Notice role="status">{t('matchBotPlaying', { controller: t(isBot(controller) ? controller : 'human') })}</Notice>
    const feedback = <>
        {!connected && <Notice role="status">{t('reconnecting')}</Notice>}
        <RoomErrorNotice t={t} code={errorCode}/>
        {botStatus === 'paused' && <Notice role="alert">{t('matchBotPaused')}</Notice>}
        {waitingRematch && <Notice role="status">{t('matchWaitingRematch')}</Notice>}
    </>
    const actions = <div className="sk-online-match-actions">
        <Action tone="quiet" disabled={busy} onClick={onBack}>{t('backProfile')}</Action>
        <Action tone="secondary" disabled={busy} onClick={onRefresh}>{t('refreshMatch')}</Action>
        {onLeave && <Action tone="secondary" disabled={locked} onClick={onLeave}>{t('leaveRoom')}</Action>}
        {onAbandon && <Action tone="danger" disabled={locked} onClick={onAbandon}>{t('abandonMatch')}</Action>}
    </div>
    const settings = <section className="sk-online-match-settings" aria-label={t('privateMatch')}>
        <strong>{t('privateMatch')}</strong>
        {identity}
        {thinking}
        {actions}
    </section>
    return <MatchChromeContext.Provider value={{ settings, feedback }}>
        <div className="sk-live-private-match">
            <div className="sk-online-match-body">
                {children || <section className="sk-next-panel sk-online-match-unavailable" aria-label={t('privateMatch')}>
                    <h1>{t('privateMatch')}</h1>
                    {identity}
                    {feedback}
                    {thinking}
                    <h2>{t('matchUnavailable')}</h2>
                    <p>{t('matchReconnectView')}</p>
                    {actions}
                </section>}
            </div>
        </div>
    </MatchChromeContext.Provider>
}
