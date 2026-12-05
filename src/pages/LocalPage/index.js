import React, { useCallback, useContext, useRef, useState } from 'react'
import { AppPreferencesContext } from '../../appPreferences'
import { resolveGameDefinition } from '../../game/editionPresentation'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import LocalHistoryGame from './LocalHistoryGame'
import { AppMatchSurface } from '../../components/Board/CoastalMatchSurface'
import MatchSetup from './MatchSetup'
import { LocalSetupFrame, LocalRecovery, LocalSaveWarning } from './LocalSetupScreen'
import { setupText } from './setupText'
import { LOCAL_MATCH_SCHEMA, LOCAL_MATCH_RULES, loadLocalMatch, localMatchHead, saveLocalMatch, clearLocalMatch, discardUnreadableMatch } from './localMatchStorage'

// Access through the port so even a browser that denies localStorage can play.
const storage = {
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
    removeItem: key => window.localStorage.removeItem(key),
}
const newId = () => window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
const token = record => ({ sessionId: record.sessionId, generation: record.generation })
const sessionFrom = record => ({ id: record.sessionId, match: record.match, viewMode: record.viewMode, record })
const saveWarning = 'saveWarning'
const conflictWarning = 'conflictWarning'

export default function LocalPage() {
    // Re-render localized setup/recovery and warnings on preference changes without remounting sessions.
    useContext(AppPreferencesContext)
    const [loaded, setLoaded] = useState(() => loadLocalMatch(storage))
    const [session, setSession] = useState(() => loaded.status === 'ok' ? sessionFrom(loaded.record) : null)
    const activeId = useRef(session?.id)
    const saved = useRef(loaded.status === 'ok' ? token(loaded.record) : null)
    const [warning, setWarning] = useState(loaded.status === 'unavailable' ? saveWarning : null)
    const activate = (match, viewMode = '3d') => {
        const next = { id: newId(), match, viewMode, record: null }
        activeId.current = next.id
        setSession(next)
    }
    const persist = useCallback(snapshot => {
        if (!session || activeId.current !== session.id) return
        const previous = saved.current
        const generation = previous?.sessionId === session.id ? previous.generation + 1 : 0
        const live = localMatchHead(snapshot).state
        const record = { schemaVersion: LOCAL_MATCH_SCHEMA, rulesVersion: LOCAL_MATCH_RULES,
            sessionId: session.id, generation, match: session.match, ...snapshot,
            viewerPlayerId: resolveLocalViewerSeat(live.G, live.ctx, session.match.controllers) }
        const result = saveLocalMatch(storage, record, previous)
        if (result.status === 'ok') { saved.current = token(record); setWarning(null) }
        else setWarning(result.status === 'conflict' ? conflictWarning : saveWarning)
    }, [session])
    const leave = () => {
        if (!window.confirm(setupText('confirmLeave'))) return
        if (saved.current) {
            const result = clearLocalMatch(storage, saved.current)
            if (result.status !== 'ok') {
                setWarning('clearWarning')
                return
            }
        }
        activeId.current = null
        saved.current = null
        setLoaded({ status: 'empty' })
        setSession(null)
    }
    const discard = () => {
        if (!window.confirm(setupText('confirmDiscard'))) return
        const result = discardUnreadableMatch(storage, loaded.status)
        if (result.status === 'ok') { setLoaded({ status: 'empty' }); setWarning(null) }
        else setWarning('discardWarning')
    }
    const recovery = !session && ['corrupt', 'incompatible'].includes(loaded.status)
    if (!session) return <LocalSetupFrame>
        <LocalSaveWarning warning={warning}/>
        {recovery ? <LocalRecovery status={loaded.status} onDiscard={discard}/> : <MatchSetup current onPlay={match => activate(match)}/>}
    </LocalSetupFrame>
    return <AppMatchSurface>
        <LocalSaveWarning warning={warning}/>
        <LocalHistoryGame key={session.id} numPlayers={session.match.numPlayers} gameDefinition={resolveGameDefinition(session.match)}
            controllers={session.match.controllers} initialViewMode={session.viewMode} initialRecord={session.record} onPersist={persist}
            onPlayAgain={mode => activate(session.match, mode)} onLeave={leave}/>
    </AppMatchSurface>
}
