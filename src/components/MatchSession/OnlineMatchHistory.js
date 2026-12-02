import React, { useEffect, useRef, useState } from 'react'
import Chevron from '../Icons/Chevron'
import { FeedbackIcon } from '../Board/r1FeedbackVisuals'
import { HistoryAction } from './HistoryAction'
import { formatAction, historyMoveLabel } from '../../game/historyPresentation'

// Newest page may arrive after several accepted commands. Keep older pages
// only when overlap proves continuity; otherwise expose the new backward cursor.
export function mergeHistoryPage(previous, incoming) {
    if (!previous || previous.matchId !== incoming.matchId) return incoming
    if (incoming.revision < previous.revision) return previous
    const seen = new Set(previous.events.map(event => event.revision))
    if (!incoming.events.some(event => seen.has(event.revision))) return incoming
    const events = new Map(previous.events.map(event => [event.revision, event]))
    incoming.events.forEach(event => events.set(event.revision, event))
    const earlier = previous.events[0].revision <= incoming.events[0].revision
    return { ...incoming, events: [...events.values()].sort((a, b) => a.revision - b.revision),
        nextBeforeRevision: earlier ? previous.nextBeforeRevision : incoming.nextBeforeRevision }
}

function toAction(event) {
    const label = event.type === 'resolveSwap' && typeof event.swapAccepted === 'boolean'
        ? event.swapAccepted ? 'Swap positions' : 'Stay'
        : historyMoveLabel(event.type)
    return { playerId: event.seat, move: event.type, label: event.cardName ? label + ': ' + event.cardName : label,
        cardName: event.cardName ?? null, details: event.details ?? [] }
}

export default function OnlineMatchHistory({ matchId, revision, connected, loadPage, open, onOpenChange, mapHostRef, activeCellIds }) {
    const [page, setPage] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(false)
    const [refresh, setRefresh] = useState(0)
    const generation = useRef({ value: 0 })

    useEffect(() => {
        const sequence = generation.current
        const ticket = ++sequence.value
        if (!open || !connected) { setLoading(false); return }
        setLoading(true)
        setError(false)
        Promise.resolve().then(() => loadPage(null)).then(incoming => {
            if (ticket !== generation.current.value) return
            if (incoming?.matchId !== matchId || !Array.isArray(incoming.events)) throw new Error('Invalid history response')
            setPage(previous => mergeHistoryPage(previous, incoming))
        }).catch(() => {
            if (ticket === generation.current.value) { setPage(null); setError(true) }
        }).finally(() => { if (ticket === generation.current.value) setLoading(false) })
        return () => { sequence.value++ }
    }, [open, connected, matchId, revision, loadPage, refresh])

    const loadOlder = async () => {
        if (loading || !connected || page?.nextBeforeRevision == null) return
        const ticket = ++generation.current.value
        const cursor = page.nextBeforeRevision
        setLoading(true)
        setError(false)
        try {
            const older = await loadPage(cursor)
            if (ticket !== generation.current.value) return
            if (older?.matchId !== matchId || !Array.isArray(older.events) ||
                older.events.some(event => event.revision >= cursor)) throw new Error('Invalid history response')
            setPage(previous => previous?.nextBeforeRevision === cursor
                ? { ...previous, events: [...older.events, ...previous.events], nextBeforeRevision: older.nextBeforeRevision }
                : previous)
        } catch {
            if (ticket === generation.current.value) { setPage(null); setError(true) }
        } finally { if (ticket === generation.current.value) setLoading(false) }
    }
    const current = page?.matchId === matchId ? page : null
    return <aside className="r1-history" aria-label="Match history">
        {open && <section className="r1-history-panel sk-online-history-panel">
            <header><strong>Match history</strong>
                <button type="button" aria-label="Minimize history" onClick={() => onOpenChange(false)}><Chevron direction="down"/></button>
            </header>
            <small>Read-only · Confirmed online actions</small>
            {!connected && <p role="status">Reconnect to update history.</p>}
            {error && <div role="alert">History unavailable. <button type="button" disabled={!connected || loading}
                onClick={() => setRefresh(value => value + 1)}>Retry</button></div>}
            {loading && <small role="status">Loading history…</small>}
            {current && !current.events.length && <p>No actions yet.</p>}
            <ol>
                {current?.events.slice().reverse().map(event => {
                    const action = toAction(event)
                    const description = formatAction(action, activeCellIds)
                    return <li key={event.revision} className="sk-online-history-item">
                        <span className="sk-history-sr-only">{event.round == null ? 'Action ' + event.revision : 'Round ' + event.round} · {description}</span>
                        <HistoryAction action={action} round={event.round} revision={event.revision} activeCellIds={activeCellIds}/>
                    </li>
                })}
            </ol>
            {current?.nextBeforeRevision != null && <button type="button" className="sk-online-history-older"
                disabled={!connected || loading} onClick={loadOlder}>Load older actions</button>}
            <small>Earlier matches may have action names only.</small>
        </section>}
        <button type="button" className="r1-history-toggle" aria-label="History" title="History" aria-expanded={open}
            onClick={() => onOpenChange(!open)}>
            <FeedbackIcon kind="clock"/> <span className="sk-history-label">History</span> <Chevron direction={open ? 'down' : 'up'}/>
        </button>
        <div className="sk-map-tool-host" ref={mapHostRef}/>
    </aside>
}
