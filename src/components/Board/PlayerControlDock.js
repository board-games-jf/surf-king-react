import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import PersonalResources, { PersonalCardCount } from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'
import { surfboardGeometry } from './surfboardGeometry'

// Temporary current-review composition boundary. Legacy keeps its original
// layout until the owner approves adoption; the game controls are shared.
export const SurfboardHudContext = createContext(false)
export const useSurfboardHud = () => useContext(SurfboardHudContext)

// The deck is a decorative, noninteractive layer, never a content mask.
function SurfboardDeck({ width, height, tailEnd, noseStart }) {
    const { width: w, height: h, outline, rail, stringer } = surfboardGeometry(width, height)
    const tail = Math.min(w, Math.max(0, tailEnd))
    const nose = Math.min(w, Math.max(0, noseStart ?? w))
    return <div className="sk-surfboard-deck-slot" aria-hidden="true">
        <svg className="sk-surfboard-deck" focusable="false" aria-hidden="true"
            viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            <path className="sk-surfboard-outline" d={outline}/>
            <path className="sk-surfboard-stringer" d={stringer}/>
            {/* Each endcap is the original inner rail, cropped to its slot.
                The button is transparent so no second shape fights the deck. */}
            {tail > 0 && <svg className="sk-surfboard-tail-cap" x="0" y="0" width={tail} height={h}
                viewBox={`0 0 ${tail} ${h}`} overflow="hidden">
                <path className="sk-surfboard-tail-fill" d={rail}/>
            </svg>}
            {nose < w && <svg className="sk-surfboard-nose-cap" x={nose} y="0" width={w-nose} height={h}
                viewBox={`${nose} 0 ${w-nose} ${h}`} overflow="hidden">
                <path className="sk-surfboard-nose-fill" d={rail}/>
            </svg>}
            <path className="sk-surfboard-rail" d={rail}/>
        </svg>
    </div>
}

// The roster owns personal resources. The deck owns commands and inventory.
function SurfboardHudCore({ inventory, actions, finish, compact }) {
    const core = useRef(null)
    const [size, setSize] = useState({ width: 360, height: 72, tailEnd: 0, noseStart: null })
    const hasInventory = !!inventory, hasFinish = !!finish
    useLayoutEffect(() => {
        const node = core.current
        const tail = node.querySelector('.sk-surfboard-inventory')
        const nose = node.querySelector('.sk-surfboard-finish')
        const measure = () => {
            const { width, height, left } = node.getBoundingClientRect()
            if (!width || !height) return
            const gap = parseFloat(getComputedStyle(node).columnGap) || 0
            const tailEnd = tail ? tail.getBoundingClientRect().right - left + gap / 2 : 0
            const noseStart = nose ? nose.getBoundingClientRect().left - left - gap / 2 : null
            setSize(previous => previous.width === width && previous.height === height &&
                previous.tailEnd === tailEnd && previous.noseStart === noseStart ? previous : { width, height, tailEnd, noseStart })
        }
        measure()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(measure)
        for (const element of [node, tail, nose]) if (element) observer.observe(element)
        return () => observer.disconnect()
    }, [hasInventory, hasFinish])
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
