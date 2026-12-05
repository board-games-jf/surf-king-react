import React, { useEffect, useState } from 'react'
import OnlineMatchHistory from '../../../../src/components/MatchSession/OnlineMatchHistory'
import CoastalMatchSurface from '../../../../src/components/Board/CoastalMatchSurface'
import { useReviewTheme } from '../../preview/ReviewTheme'
import { initializeHomeLocale } from '../../preview/homeLocale'

// A public event response fixture only; the production component owns the
// disclosure, paging and read-only action rows.
const events = Array.from({ length: 24 }, (_, i) => ({
    revision: i + 1, seat: i % 4, round: Math.floor(i / 4) + 1, type: 'pass'
}))
const loadPage = async cursor => {
    const eligible = events.filter(event => cursor == null || event.revision < cursor)
    const page = eligible.slice(-12)
    return { matchId: 'history-review', revision: 24, events: page,
        nextBeforeRevision: eligible.length > page.length ? page[0].revision : null }
}
function Review({ connected = true, locale = 'en' }) {
    const [theme] = useReviewTheme()
    const [open, setOpen] = useState(true)
    const [loaded, setLoaded] = useState(null)
    useEffect(() => {
        let active = true
        initializeHomeLocale(locale).then(() => { if (active) setLoaded(locale) })
        return () => { active = false }
    }, [locale])
    if (loaded !== locale) return null
    return <CoastalMatchSurface theme={theme} locale={locale}>
        <div className="r1-local-history-game sk-online-history-board" data-edition="r1">
            <OnlineMatchHistory matchId="history-review" revision={24} connected={connected} loadPage={loadPage}
                open={open} onOpenChange={setOpen}/>
        </div>
    </CoastalMatchSurface>
}
export default { title: 'Gameplay/History', component: Review,
    parameters: { layout: 'fullscreen', docs: { description: { component: 'The actual online public history rail with paginated event fixtures. Expand and restore the same history content; local preview/fork is available in Gameplay/Match.' } } },
    argTypes: { locale: { control: 'select', options: ['en','pt-PT','pt-BR','fr','es'] } } }
export const Online = { name: 'Online / read-only history' }
export const Reconnecting = { name: 'Online / reconnecting', args: { connected: false } }
