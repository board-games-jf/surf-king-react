import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import PersonalResources, { PersonalCardCount } from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'

// Temporary current-review composition boundary. Legacy keeps its original
// layout until the owner approves adoption; the game controls are shared.
export const SurfboardHudContext = createContext(false)
export const useSurfboardHud = () => useContext(SurfboardHudContext)

// The deck is a decorative, noninteractive layer, never a content mask.
function SurfboardDeck({ width, height }) {
    // The ends retain their curvature as the middle expands with real content.
    const w = Math.max(width, 80), h = Math.max(height, 60), mid = h / 2
    const tail = Math.min(20, w * .15), nose = Math.min(38, w * .25)
    const outline = `M${tail} 2 Q4 2 3 ${mid} Q4 ${h-2} ${tail} ${h-2} H${w-nose} Q${w-12} ${h-2} ${w-2} ${mid} Q${w-12} 2 ${w-nose} 2Z`
    const rail = `M${tail+2} 7 Q9 7 8 ${mid} Q9 ${h-7} ${tail+2} ${h-7} H${w-nose} Q${w-17} ${h-7} ${w-8} ${mid} Q${w-17} 7 ${w-nose} 7Z`
    return <div className="sk-surfboard-deck-slot" aria-hidden="true">
        <svg className="sk-surfboard-deck" focusable="false" aria-hidden="true"
            viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            <path className="sk-surfboard-outline" d={outline}/>
            <path className="sk-surfboard-rail" d={rail}/>
            <path className="sk-surfboard-stringer" d={`M8 ${mid} H${w-8}`}/>
        </svg>
    </div>
}

// The roster owns personal resources. The deck owns commands and inventory.
function SurfboardHudCore({ inventory, actions, finish, compact }) {
    const core = useRef(null)
    const [size, setSize] = useState({ width: 360, height: 68 })
    useLayoutEffect(() => {
        const node = core.current
        const measure = () => {
            const { width, height } = node.getBoundingClientRect()
            if (width && height) setSize(previous => previous.width === width && previous.height === height ? previous : { width, height })
        }
        measure()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    return <div ref={core} className="sk-surfboard-core" data-compact={compact || undefined} data-finish={!!finish || undefined}>
        <SurfboardDeck {...size}/>
        {inventory && <div className="sk-surfboard-inventory">{inventory}</div>}
        {!compact && <div className="sk-surfboard-actions">{actions}</div>}
        {finish && <div className="sk-surfboard-finish">{finish}</div>}
    </div>
}

// Keep identity and resource ownership independent of the current acting
// player. Complex decisions occupy a separate tray above the persistent core.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, inventory, details, finish, compact = false, children }) {
    const surfboard = useSurfboardHud()
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const player = id == null ? null : G.players[id]
    if (id == null && React.Children.toArray(children).length === 0) return null
    if (surfboard && player) {
        return <div className="sk-personal-dock r1-glass" data-hud-layout="surfboard" role="group" aria-label="Player control dock">
            <div className="sk-surfboard-tray">{details}</div>
            <SurfboardHudCore inventory={inventory || (showCardCount ? <PersonalCardCount count={player.cards.length}/> : null)}
                compact={compact || React.Children.count(children) === 0} actions={children} finish={finish}/>
        </div>
    }
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {inventory}
        {details}
        {children}
    </div>
}
