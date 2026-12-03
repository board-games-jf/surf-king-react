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
            <path className="sk-surfboard-outline" d="M20 14 C104 -2 217 0 282 19 Q333 32 355 64 Q333 96 282 109 C217 128 104 130 20 114 Q-10 64 20 14Z"/>
            <path className="sk-surfboard-rail" d="M24 19 C105 3 216 5 281 24 Q326 37 347 64 Q326 91 281 104 C216 123 105 125 24 109 Q-1 64 24 19Z"/>
        </svg>
    </div>
}

function SurfboardHudCore({ inventory, resources, actions }) {
    return <div className="sk-surfboard-core">
        <SurfboardDeck/>
        <div className="sk-surfboard-inventory">{inventory}</div>
        {resources}
        <div className="sk-surfboard-actions">{actions}</div>
    </div>
}

// Keep identity and resource ownership independent of the current acting
// player. Complex decisions occupy a separate tray above the persistent core.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, inventory, details, children }) {
    const surfboard = useSurfboardHud()
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const player = id == null ? null : G.players[id]
    if (id == null && React.Children.toArray(children).length === 0) return null
    if (surfboard && player) {
        return <div className="sk-personal-dock r1-glass" data-hud-layout="surfboard" role="group" aria-label="Player control dock">
            <div className="sk-surfboard-tray">{details}</div>
            <SurfboardHudCore inventory={inventory || (showCardCount ? <PersonalCardCount count={player.cards.length}/> : null)}
                resources={<PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={false}/>}
                actions={children}/>
        </div>
    }
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {inventory}
        {details}
        {children}
    </div>
}
