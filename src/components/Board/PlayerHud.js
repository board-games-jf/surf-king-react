import React, { createContext, useEffect, useId, useRef, useState } from 'react'
import Chevron from '../Icons/Chevron'
import PlayerIcon from './PlayerIcon'
import PlayerHudUtilities from './PlayerHudUtilities'
import useMediaQuery from '@mui/material/useMediaQuery'

export const RosterExpandedContext = createContext(true)

// The persistent roster and transient messages share a mobile stack without
// resizing the board canvas or coupling presentation to either rule engine.
export default function PlayerHud({ G, ctx, round, players, feedback, event, viewSettings }) {
    const roster = useRef(null)
    const listId = useId()
    const compact = useMediaQuery('(max-width: 800px), (max-height: 520px) and (orientation: landscape)')
    const [override, setOverride] = useState(null)
    const expanded = override ?? !compact
    const current = G?.players?.[ctx?.currentPlayer]
    const playerCount = Object.keys(G?.players || {}).length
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
            <PlayerHudUtilities G={G} viewSettings={viewSettings} expanded={expanded} onTogglePlayers={() => setOverride(!expanded)}/>
            <div className="sk-player-hud-header" data-has-round={Boolean(round)}>
                {round}
                <div className="sk-roster-panel">
                    <button className="sk-roster-toggle" type="button" aria-expanded={expanded} aria-controls={listId}
                        aria-label={toggleLabel + (current ? ', current Player ' + (current.position + 1) : '')}
                        title={toggleLabel} onClick={() => setOverride(!expanded)}>
                        {!expanded && current && <PlayerIcon playerId={Number(current.position)} variant="sk-roster-current-avatar"/>}
                        <strong><span>Players</span>{playerCount > 0 && <><span className="sk-roster-separator"> · </span><span className="sk-roster-count">{playerCount}</span></>}</strong>
                        <Chevron direction={expanded ? 'up' : 'down'}/>
                    </button>
                    <div id={listId} className="sk-player-hud-list">
                        <RosterExpandedContext.Provider value={expanded}>{players}</RosterExpandedContext.Provider>
                    </div>
                </div>
            </div>
        </div>
        <div className="sk-hud-feedback">{feedback}{event}</div>
    </div>
}
