import React, { useId, useRef, useState } from 'react'
import { FeedbackIcon } from './r1FeedbackVisuals'

const tools = [['settings', 'Settings'], ['help', 'Help'], ['dice', 'Last dice result']]

function UtilityIcon({ kind }) {
    if (kind === 'dice') return <FeedbackIcon kind="dice"/>
    if (kind === 'help') return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" d="M8 7a4 4 0 1 1 6 3.5c-1.6 1-2 2-2 3.5"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/></svg>
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m9 2 6 0 .6 3 2 .9 2.6-1.5 3 5.2-2.2 2 .1 2.2 2.1 2-3 5.2-2.8-1.2-1.9 1-.5 3h-6l-.6-3-2-1-2.6 1.4-3-5.2 2.2-2-.1-2.2-2.1-2 3-5.2 2.8 1.2 1.9-1z" transform="translate(1 0) scale(.91)"/><circle cx="12" cy="12" r="4.3" fill="#07333f"/></svg>
}

export default function MatchUtilities({ G, viewSettings, expanded, onTogglePlayers, hidden = false }) {
    const [open, setOpen] = useState(null)
    const panelId = useId()
    const active = useRef(null)
    const close = () => { setOpen(null); active.current?.focus() }
    const attack = G?.atkDices || [], defense = G?.defDices || []
    return <div hidden={hidden} className="sk-roster-utilities" onKeyDown={event => {
        if (event.key === 'Escape' && open) { event.stopPropagation(); close() }
    }}>
        <div className="sk-roster-utility-row" role="group" aria-label="Match utilities">
            {tools.map(([kind, label]) => <button key={kind} type="button" className="sk-roster-utility" title={label}
                aria-label={label} aria-expanded={open === kind} aria-controls={open === kind ? panelId : undefined}
                onClick={event => { active.current = event.currentTarget; setOpen(value => value === kind ? null : kind) }}>
                <UtilityIcon kind={kind}/>
            </button>)}
        </div>
        {open && <section id={panelId} className="sk-roster-utility-panel" aria-label={tools.find(([kind]) => kind === open)[1]}>
            <header><strong>{tools.find(([kind]) => kind === open)[1]}</strong><button type="button" aria-label="Close match utility" onClick={close}>×</button></header>
            {open === 'settings' && <>
                {viewSettings && <div className="sk-roster-utility-options" role="group" aria-label="Board view">
                    {['2d','3d'].map(mode => <button key={mode} type="button" aria-pressed={viewSettings.mode === mode} onClick={() => viewSettings.onChange(mode)}>{mode.toUpperCase()}</button>)}
                </div>}
                <button type="button" onClick={onTogglePlayers}>{expanded ? 'Minimize players' : 'Restore players'}</button>
            </>}
            {open === 'help' && <p>Energy and cards are shown next to each player. Select a player to focus the camera. The highlighted player is taking their turn. Use the surfboard for available actions.</p>}
            {open === 'dice' && (attack.length || defense.length ? <p>Attacker: {attack.join(' · ') || '—'}<br/>Defender: {defense.join(' · ') || '—'}</p> : <p>No dice result available.</p>)}
        </section>}
    </div>
}
