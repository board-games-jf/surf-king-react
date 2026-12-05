import React, { useLayoutEffect, useRef, useState } from 'react'
import intl from 'react-intl-universal'
import Chevron from '../Icons/Chevron'
import { FeedbackIcon } from '../Board/r1FeedbackVisuals'
import '../../pages/LocalPage/LocalHistoryGame.css'

const defaults = {
    "title": "Match history",
    "toggle": "History",
    "expand": "Expand history",
    "restore": "Restore corner history",
    "minimize": "Minimize history",
    "onlineReadOnly": "Read-only · Confirmed online actions",
    "reconnect": "Reconnect to update history.",
    "unavailable": "History unavailable.",
    "retry": "Retry",
    "loading": "Loading history…",
    "empty": "No actions yet.",
    "older": "Load older actions",
    "legacy": "Earlier matches may have action names only.",
    "timeline": "Timeline",
    "playing": "playing",
    "preview": "Previewing a past state",
    "back": "Back to game",
    "fork": "Play from here",
    "localNote": "Timelines are kept for this local session.",
    "leave": "Leave room"
}
export const historyText = key => intl.get('ui.history.' + key).d(defaults[key])

function SizeIcon({ expanded }) {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {expanded ? <path d="M4 10h6V4m10 10h-6v6M4 4l6 6m10 10-6-6"/> :
            <path d="M14 4h6v6M10 20H4v-6m16-10-6 6M4 20l6-6"/>}
    </svg>
}

// Keep the same DOM and content when switching between a non-modal corner
// panel and the native top-layer modal. No session data is owned here.
function HistoryPanel({ children, className = '', onClose }) {
    const [expanded, setExpanded] = useState(false)
    const dialog = useRef(null)
    const size = useRef(null)
    const initialized = useRef(false)
    useLayoutEffect(() => {
        const node = dialog.current
        const list = node.querySelector('ol')
        const scroll = list?.scrollTop ?? 0
        if (node.open) {
            if (typeof node.close === 'function') node.close()
            else node.removeAttribute('open')
        }
        if (expanded && typeof node.showModal === 'function') node.showModal()
        else node.setAttribute('open', '')
        if (initialized.current) size.current?.focus({ preventScroll: true })
        if (list) list.scrollTop = scroll
        initialized.current = true
    }, [expanded])
    const restore = event => {
        event.preventDefault()
        event.stopPropagation()
        if (expanded) setExpanded(false)
        else onClose()
    }
    const minimize = () => {
        if (typeof dialog.current?.close === 'function') dialog.current.close()
        onClose()
    }
    return <dialog ref={dialog} className={'r1-history-panel ' + className}
        aria-label={historyText('title')} aria-modal={expanded || undefined}
        data-history-layout={expanded ? 'modal' : 'corner'}
        onCancel={restore} onKeyDown={event => { if (event.key === 'Escape') restore(event) }}>
        <header><strong>{historyText('title')}</strong>
            <div className="sk-history-header-actions">
                <button ref={size} type="button" className="sk-history-size" aria-label={historyText(expanded ? 'restore' : 'expand')}
                    title={historyText(expanded ? 'restore' : 'expand')} aria-haspopup={expanded ? undefined : 'dialog'}
                    onClick={() => setExpanded(value => !value)}><SizeIcon expanded={expanded}/></button>
                <button type="button" aria-label={historyText('minimize')} title={historyText('minimize')} onClick={minimize}><Chevron direction="down"/></button>
            </div>
        </header>
        {children}
    </dialog>
}

export default function HistoryRail({ open, onOpenChange, mapHostRef, panelClassName, children }) {
    const toggle = useRef(null)
    const close = () => { onOpenChange(false); toggle.current?.focus({ preventScroll: true }) }
    return <aside className="r1-history" aria-label={historyText('title')}>
        {open && <HistoryPanel className={panelClassName} onClose={close}>{children}</HistoryPanel>}
        <button ref={toggle} type="button" className="r1-history-toggle" aria-label={historyText('toggle')}
            title={historyText('toggle')} aria-expanded={open} onClick={() => onOpenChange(!open)}>
            <FeedbackIcon kind="clock"/> <span className="sk-history-label">{historyText('toggle')}</span> <Chevron direction={open ? 'down' : 'up'}/>
        </button>
        <div className="sk-map-tool-host" ref={mapHostRef}/>
    </aside>
}
