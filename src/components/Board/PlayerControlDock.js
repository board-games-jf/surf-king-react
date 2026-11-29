import React from 'react'
import PersonalResources from './PersonalResources'

// One persistent control surface. Edition-specific actions are supplied as
// children; identity never changes merely because the action mode changes.
export default function PlayerControlDock({ G, ctx, controllers, viewerPlayerId, showCardCount = true, children }) {
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={viewerPlayerId} showCardCount={showCardCount}/>
        {children}
    </div>
}
