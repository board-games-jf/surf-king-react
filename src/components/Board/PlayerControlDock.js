import React, { createContext, useContext } from 'react'
import PersonalResources, { PersonalCardCount } from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'

// Temporary current-review composition boundary. Legacy keeps its original
// layout until the owner approves adoption; the game controls are shared.
export const SurfboardHudContext = createContext(false)
export const useSurfboardHud = () => useContext(SurfboardHudContext)

// The deck is a decorative, noninteractive layer, never a content mask.
function SurfboardDeck() {
    return <div className="sk-surfboard-deck-slot" aria-hidden="true">
        <svg className="sk-surfboard-deck" focusable="false" aria-hidden="true"
            viewBox="0 0 360 128" preserveAspectRatio="none">
            <path className="sk-surfboard-outline" d="M24 10 Q68 3 120 3 L250 3 Q318 3 355 64 Q318 125 250 125 L120 125 Q68 125 24 118 Q0 64 24 10Z"/>
            <path className="sk-surfboard-rail" d="M28 15 Q72 8 120 8 L250 8 Q313 8 348 64 Q313 120 250 120 L120 120 Q72 120 28 113 Q7 64 28 15Z"/>
            <path className="sk-surfboard-stringer" d="M10 64 H350"/>
        </svg>
    </div>
}

// The roster owns personal resources. The deck owns commands and inventory.
function SurfboardHudCore({ inventory, actions, compact }) {
    return <div className="sk-surfboard-core" data-compact={compact || undefined}>
        <SurfboardDeck/>
        {!compact && <div className="sk-surfboard-actions">{actions}</div>}
        <div className="sk-surfboard-inventory">{inventory}</div>
    </div>
}

// Keep identity and resource ownership independent of the current acting
// player. Complex decisions occupy a separate tray above the persistent core.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, inventory, details, compact = false, children }) {
    const surfboard = useSurfboardHud()
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const player = id == null ? null : G.players[id]
    if (id == null && React.Children.toArray(children).length === 0) return null
    if (surfboard && player) {
        return <div className="sk-personal-dock r1-glass" data-hud-layout="surfboard" role="group" aria-label="Player control dock">
            <div className="sk-surfboard-tray">{details}</div>
            <SurfboardHudCore inventory={inventory || (showCardCount ? <PersonalCardCount count={player.cards.length}/> : null)}
                compact={compact || React.Children.count(children) === 0} actions={children}/>
        </div>
    }
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {inventory}
        {details}
        {children}
    </div>
}
