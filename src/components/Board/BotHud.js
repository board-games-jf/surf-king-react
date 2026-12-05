import React, { createContext, useContext } from 'react'
import { botLabel } from '../../game/bots/controllers'
import './BotHud.css'

// Session owns automation; shared presentation only receives public status and commands.
export const BotHudContext = createContext(null)
export const useBotHud = () => useContext(BotHudContext)

function RobotIcon() {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v3M10 3h4M3 10v6M21 10v6"/>
        <rect x="5" y="6" width="14" height="14" rx="4"/>
        <path d="M10 16h4"/><circle cx="9" cy="11" r="1" fill="currentColor"/><circle cx="15" cy="11" r="1" fill="currentColor"/>
    </svg>
}

export function BotIdentity({ level, text }) {
    return <small className="sk-bot-identity" title={text ? text(level) : botLabel(level)}><RobotIcon/>{text ? text(level) : botLabel(level).replace(' bot', '')}</small>
}

export function BotControls({ text } = {}) {
    const hud = useBotHud()
    if (!hud) return null
    const pauseLabel = text ? text(hud.paused ? 'draftResumeBots' : 'draftPauseBots') : hud.paused ? 'Resume bots' : 'Pause bots'
    const speedLabel = text ? text(hud.fast ? 'draftNormalSpeed' : 'draftFastBots') : hud.fast ? 'Normal speed' : 'Fast bots'
    return <div className="sk-bot-controls" role="group" aria-label={text ? text("draftBotControls") : "Bot controls"}>
        <span className="sk-bot-controls-label"><RobotIcon/> AI</span>
        <button type="button" aria-label={pauseLabel} title={pauseLabel} aria-pressed={hud.paused} onClick={hud.togglePaused}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {hud.paused ? <path d="M8 5l12 7-12 7Z"/> : <><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></>}
            </svg>
        </button>
        <button type="button" aria-label={speedLabel} title={speedLabel} aria-pressed={hud.fast} onClick={hud.toggleFast}>{hud.fast ? text ? text('draftFast') : 'Fast' : '1×'}</button>
    </div>
}
