import React, { useContext, useEffect, useId, useRef, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import PlayerHud from './PlayerHud'
import MatchStatus from './MatchStatus'
import MatchUtilities, { MatchChromeContext } from './MatchUtilities'

// Composition only: coordinate disclosure and measure the complete HUD stack.
// Individual components can be mounted without the other match widgets.
export default function MatchHud({ G, ctx, round, players, feedback, event, viewSettings, section = 'all' }) {
    const chrome = useContext(MatchChromeContext)
    const roster = useRef(null)
    const listId = useId()
    const compact = useMediaQuery('(max-width: 800px), (max-height: 520px) and (orientation: landscape)')
    const [override, setOverride] = useState(null)
    const expanded = override ?? (section === 'players' || !compact)
    const onToggle = () => setOverride(!expanded)
    const show = name => section === 'all' || section === name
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
        <div className="sk-player-hud-roster" ref={roster} data-match-hud-section={section}>
            {show('utilities') && <MatchUtilities G={G} hidden={section === 'all'}/>}
            <div className="sk-player-hud-header" data-has-round={Boolean(round && show('status'))}>
                {show('status') && <MatchStatus G={G} ctx={ctx} round={round} expanded={expanded} onToggle={onToggle} listId={show('players') ? listId : undefined}/>}
                {show('players') && <PlayerHud players={players} expanded={expanded} listId={listId}/>}
            </div>
        </div>
        <div className="sk-hud-feedback">{section === 'all' && chrome?.feedback}{feedback}{event}</div>
    </div>
}
