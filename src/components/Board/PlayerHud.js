import React, { useEffect, useId, useRef, useState } from 'react'
import Chevron from '../Icons/Chevron'
import PlayerIcon from './PlayerIcon'
import { useBotHud } from './BotHud'

// The persistent roster and transient messages share a mobile stack without
// resizing the board canvas or coupling presentation to either rule engine.
export default function PlayerHud({ G, ctx, round, players, feedback, event }) {
    const roster = useRef(null)
    const listId = useId()
    const [expanded, setExpanded] = useState(false)
    const botHud = useBotHud()
    const current = G?.players?.[ctx?.currentPlayer]
    const playerCount = Object.keys(G?.players || {}).length
    const currentStatus = current && botHud?.activePlayerId === current.position ? botHud.status : null
    const toggleLabel = expanded ? 'Minimize players' : 'Restore players'
    useEffect(() => {
        const element = roster.current
        const match = element?.closest('.surf-match')
        if (!match) return
        const update = () => {
            const bounds = element.getBoundingClientRect()
            if (!bounds.height) {
                match.style.removeProperty('--sk-mobile-roster-end')
                return
            }
            const end = Math.ceil(bounds.bottom - match.getBoundingClientRect().top + 4)
            match.style.setProperty('--sk-mobile-roster-end', end + 'px')
        }
        update()
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
        observer?.observe(element)
        window.addEventListener('resize', update)
        return () => {
            observer?.disconnect()
            window.removeEventListener('resize', update)
            match.style.removeProperty('--sk-mobile-roster-end')
        }
    }, [expanded])
    return <div className="sk-player-hud" data-expanded={expanded}>
        <div className="sk-player-hud-roster" ref={roster}>
            <div className="sk-player-hud-header" data-has-round={Boolean(round)}>
                {round}
                <button className="sk-roster-toggle" type="button" aria-expanded={expanded} aria-controls={listId}
                    aria-label={toggleLabel + (current ? ', current Player ' + (current.position + 1) : '') + (currentStatus ? ', ' + currentStatus : '')}
                    title={toggleLabel} onClick={() => setExpanded(value => !value)}>
                    {current && <PlayerIcon playerId={current.position}/>}
                    <span className="sk-roster-toggle-copy">
                        <strong>Players{playerCount > 0 ? ' · ' + playerCount : ''}</strong>
                        {current && <small>{currentStatus || 'Player ' + (current.position + 1) + ' playing'}</small>}
                    </span>
                    <Chevron direction={expanded ? 'up' : 'down'}/>
                </button>
            </div>
            <div id={listId} className="sk-player-hud-list">{players}</div>
        </div>
        {feedback}
        {event}
    </div>
}
