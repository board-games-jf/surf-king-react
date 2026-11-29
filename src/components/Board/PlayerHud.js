import React, { useEffect, useRef } from 'react'

// The persistent roster and transient messages share a mobile stack without
// resizing the board canvas or coupling presentation to either rule engine.
export default function PlayerHud({ round, players, feedback, event }) {
    const roster = useRef(null)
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
    }, [])
    return <div className="sk-player-hud">
        <div className="sk-player-hud-roster" ref={roster}>{round}{players}</div>
        {feedback}
        {event}
    </div>
}
