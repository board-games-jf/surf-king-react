import React, { useEffect, useState } from 'react'
import CoastalMatchSurface from '../../../../src/components/Board/CoastalMatchSurface'
import PrivateMatchFrame from '../../../../src/components/CoastalHome/PrivateMatchFrame'
import { initializeHomeLocale, homeText } from '../../preview/homeLocale'
import { useReviewTheme } from '../../preview/ReviewTheme'

function Review({ connected = true, busy = false, botStatus, finished = false, locale = 'en', onAction }) {
    const [theme] = useReviewTheme()
    const [loadedLocale, setLoadedLocale] = useState(null)
    useEffect(() => { let active = true; initializeHomeLocale(locale).then(() => { if (active) setLoadedLocale(locale) }); return () => { active = false } }, [locale])
    if (loadedLocale !== locale) return null
    return <CoastalMatchSurface theme={theme} locale={locale} embedded>
        <PrivateMatchFrame t={homeText} viewerSeat={0} currentPlayer={1} controller="hard" botStatus={botStatus}
            connected={connected} busy={busy} errorCode={connected ? '' : 'TEMPORARY_UNAVAILABLE'}
            waitingRematch={finished} onBack={() => onAction('back')}
            onRefresh={() => onAction('refresh')} onAbandon={finished ? undefined : () => onAction('abandon')}
            onLeave={finished ? () => onAction('leave') : undefined}/>
    </CoastalMatchSurface>
}
export default { title: 'Gameplay/Private match status', component: Review,
    args: { onAction: () => {}, locale: 'en' }, argTypes: { locale: { control: 'select', options: ['en','pt-PT','pt-BR','fr','es'] } }, parameters: { layout: 'fullscreen', docs: { description: { component: 'The production private-match frame with a deliberately unavailable board projection. No server, command or match simulation. Real board and result scenarios remain in Gameplay/Match and Gameplay/Result.' } } } }
export const Unavailable = { name: 'Match unavailable' }
export const Reconnecting = { name: 'Reconnecting', args: { connected: false } }
export const BotPaused = { name: 'Bot paused', args: { botStatus: 'paused' } }
export const BotThinking = { name: 'Bot thinking', args: { botStatus: 'thinking' } }
export const WaitingRematch = { name: 'Waiting for rematch', args: { finished: true } }
