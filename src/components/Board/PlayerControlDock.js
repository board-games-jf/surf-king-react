import React from 'react'
import PersonalResources from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'

// Decorative deck only. The semantic controls remain independent of its shape.
function SurfboardDeck() {
    return <svg className="sk-surfboard-deck" hidden aria-hidden="true" focusable="false"
        viewBox="0 0 360 128" preserveAspectRatio="none">
        <path className="sk-surfboard-outline" d="M25 14 C104 -2 217 0 282 19 Q333 32 355 64 Q333 96 282 109 C217 128 104 130 25 114 Q7 64 25 14Z"/>
        <path className="sk-surfboard-rail" d="M29 19 C105 3 216 5 281 24 Q326 37 347 64 Q326 91 281 104 C216 123 105 125 29 109 Q15 64 29 19Z"/>
        <path className="sk-surfboard-stringer" d="M20 64 H348"/>
    </svg>
}

// One persistent control surface. Edition-specific actions are supplied as
// children; identity never changes merely because the action mode changes.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, children }) {
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    if (id == null && React.Children.toArray(children).length === 0) return null
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <SurfboardDeck/>
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {children}
    </div>
}
