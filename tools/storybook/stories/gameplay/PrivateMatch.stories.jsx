import React, { useEffect, useState } from 'react'
import CoastalMatchSurface from '../../../../src/components/Board/CoastalMatchSurface'
import PrivateMatchFrame from '../../../../src/components/CoastalHome/PrivateMatchFrame'
import { initializeHomeLocale, homeText } from '../../preview/homeLocale'
import { useReviewTheme } from '../../preview/ReviewTheme'
import HudPreview from '../../preview/HudPreview'
import { initialState } from '../../fixtures/gameFixtures'

function Review({ connected = true, busy = false, botStatus, finished = false, liveHud = false, locale = 'en', onAction }) {
    const [theme] = useReviewTheme()
    const [loadedLocale, setLoadedLocale] = useState(null)
    useEffect(() => { let active = true; initializeHomeLocale(locale).then(() => { if (active) setLoadedLocale(locale) }); return () => { active = false } }, [locale])
    if (loadedLocale !== locale) return null
    const active = liveHud ? Number(initialState('dynamic', 4).ctx.currentPlayer) : 1
    const viewer = liveHud ? (active + 1) % 4 : 0
    return <CoastalMatchSurface theme={theme} locale={locale} embedded>
        <PrivateMatchFrame t={homeText} viewerSeat={viewer} currentPlayer={active} controller="hard" botStatus={botStatus}
            connected={connected} busy={busy} errorCode={connected ? '' : 'TEMPORARY_UNAVAILABLE'}
            waitingRematch={finished} onBack={() => onAction('back')}
            onRefresh={() => onAction('refresh')} onAbandon={finished ? undefined : () => onAction('abandon')}
            onLeave={finished ? () => onAction('leave') : undefined}>
            {liveHud && <HudPreview edition="dynamic" numPlayers={4} waiting roster/>}
        </PrivateMatchFrame>
    </CoastalMatchSurface>
}
export default { title: 'Gameplay/Private match status', component: Review,
    args: { onAction: () => {}, locale: 'en' }, argTypes: { locale: { control: 'select', options: ['en','pt-PT','pt-BR','fr','es'] } }, parameters: { layout: 'fullscreen', docs: { description: { component: 'The production private-match frame with unavailable and shared live HUD fixtures. No server, command or match simulation. The live HUD uses existing components; real board and result scenarios remain in Gameplay/Match and Gameplay/Result.' } } } }
export const Unavailable = { name: 'Match unavailable' }
export const Reconnecting = { name: 'Reconnecting', args: { connected: false } }
export const BotPaused = { name: 'Bot paused', args: { botStatus: 'paused' } }
export const BotThinking = { name: 'Bot thinking', args: { botStatus: 'thinking' } }
export const WaitingRematch = { name: 'Waiting for rematch', args: { finished: true } }

export const LiveHud = { name: 'Live HUD / settings', args: { liveHud: true } }
export const LiveReconnect = { name: 'Live HUD / reconnecting', args: { liveHud: true, connected: false } }
