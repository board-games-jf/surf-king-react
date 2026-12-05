import React, { useCallback, useRef, useState } from 'react'
import { resolveGameDefinition } from '../../game/editionPresentation'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import LocalHistoryGame from './LocalHistoryGame'
import { AppMatchSurface } from '../../components/Board/CoastalMatchSurface'
import MatchSetup from './MatchSetup'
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
const saveWarning = 'Local progress could not be saved. You can continue playing, but refreshing may restore an earlier match.'
const conflictWarning = 'The saved match changed in another session. This session will not overwrite it.'

export default function LocalPage() {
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
        if (!window.confirm('Leave this room and discard local match progress?')) return
        if (saved.current) {
            const result = clearLocalMatch(storage, saved.current)
            if (result.status !== 'ok') {
                setWarning('The saved match could not be cleared. Your current match is still open.')
                return
            }
        }
        activeId.current = null
        saved.current = null
        setLoaded({ status: 'empty' })
        setSession(null)
    }
    const discard = () => {
        if (!window.confirm('Discard the unreadable local save and start a new match?')) return
        const result = discardUnreadableMatch(storage, loaded.status)
        if (result.status === 'ok') { setLoaded({ status: 'empty' }); setWarning(null) }
        else setWarning('The saved match changed or could not be cleared. Reload to check it again.')
    }
    const recovery = !session && ['corrupt', 'incompatible'].includes(loaded.status)
    return <>
        {warning && <div className="sk-local-save-warning" role="alert">{warning}</div>}
        {recovery ? <main className="sk-match-setup"><section className="sk-setup-panel">
            <h1>Local match recovery</h1>
            <p role="alert">{loaded.status === 'incompatible' ? 'The saved match uses an incompatible version.' : 'The saved match could not be read.'} Your save has not been deleted.</p>
            <button type="button" onClick={discard}>Discard saved match</button>
        </section></main> : !session ? <MatchSetup onPlay={match => activate(match)}/> :
            <AppMatchSurface><LocalHistoryGame key={session.id} numPlayers={session.match.numPlayers} gameDefinition={resolveGameDefinition(session.match)}
                controllers={session.match.controllers} initialViewMode={session.viewMode} initialRecord={session.record} onPersist={persist}
                onPlayAgain={mode => activate(session.match, mode)} onLeave={leave}/></AppMatchSurface>}
    </>
}
