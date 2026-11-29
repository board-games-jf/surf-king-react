import React from 'react'
import PersonalResources from './PersonalResources'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'

// One persistent control surface. Edition-specific actions are supplied as
// children; identity never changes merely because the action mode changes.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, children }) {
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    if (id == null && React.Children.toArray(children).length === 0) return null
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {children}
    </div>
}
