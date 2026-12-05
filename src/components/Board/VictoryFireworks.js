import React, { useCallback, useEffect, useRef, useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { appendFireworkBurst, createFireworkBurst, FIREWORK_LIFETIME_MS } from './victoryFireworkParticles'
import './VictoryFireworks.css'

// Shared result fireworks. CSS owns finite visual playback.
export default function VictoryFireworks({ playerId, reduced = false, automatic = false, claimAutomatic, label = 'Launch fireworks' }) {
    const [bursts, setBursts] = useState([])
    const nextId = useRef(0)
    const launched = useRef(false)
    const launch = useCallback(() => {
        const burst = createFireworkBurst(nextId.current++, PLAYER_BOARD_COLORS[Number(playerId)] || '#ffdc85')
        setBursts(current => appendFireworkBurst(current, burst))
    }, [playerId])
    useEffect(() => {
        if (!automatic || launched.current) return
        launched.current = true
        if (!claimAutomatic || claimAutomatic()) launch()
    }, [automatic, claimAutomatic, launch])
    const remove = id => setBursts(current => current.filter(burst => burst.id !== id))
    return <>
        <div className="sk-firework-layer" aria-hidden="true" data-testid="victory-fireworks">
            {bursts.map(burst => <div key={burst.id} data-testid="victory-firework-burst"
                className={'sk-firework-burst' + (reduced ? ' sk-firework-reduced' : '')}
                style={{ left: burst.x + '%', top: burst.y + '%', '--firework-life': FIREWORK_LIFETIME_MS + 'ms' }}
                onAnimationEnd={event => { if (event.target === event.currentTarget) remove(burst.id) }}>
                {burst.particles.map((particle, index) => <span key={index} className="sk-firework-particle"
                    style={{ '--spark-x': particle.dx + 'vmin', '--spark-y': particle.dy + 'vmin',
                        '--spark-angle': particle.angle + 'deg', '--spark-color': particle.color }}/>)}
            </div>)}
        </div>
        <button type="button" className="sk-firework-launch" aria-label={label} title={label} onClick={launch}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <path d="M12 20c0-7 3-10 7-13M12 20c0-7-3-10-7-13M12 20V6M4 3v4M2 5h4M20 2v4M18 4h4M12 1v3M10.5 2.5h3M3 12l2 1M21 12l-2 1"/>
            </svg>
        </button>
    </>
}
