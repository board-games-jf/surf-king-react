import React, { createContext, useContext } from 'react'
import intl from 'react-intl-universal'
import PlayerIcon from './PlayerIcon'
import { editionRoundOrder } from '../../game/editionPresentation'
import { getPlayerHudStatus } from './r1HudState'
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

// The waiting wing reads public initiative, not another player's private hand.
function TurnContext({ G, ctx, viewerId }) {
    const order = editionRoundOrder(G, ctx)
    const active = order.find(entry => entry.status === 'now')
    if (!active) return null
    const slot = order.findIndex(entry => String(entry.id) === String(viewerId))
    const status = slot >= 0 ? getPlayerHudStatus(order, slot) : null
    const number = Number(active.id) + 1
    const label = intl.get('ui.hud.activeTurn', { number }).d("Player " + number + "'s turn")
    const next = status === 'upNext' ? intl.get('ui.hud.upNext').d("You're next") :
        status === 'played' ? intl.get('ui.hud.turnCompleted').d('Turn completed') :
        intl.get('ui.hud.waiting').d('Waiting for your turn')
    const phase = {
        recover: ['recovering', 'Recovering'],
        maneuver: ['moving', 'Movement'],
        current_first: ['moving', 'Movement'],
        current_second: ['moving', 'Movement'],
        drop_in: ['attacking', 'Drop In'],
        swap_attack: ['attacking', 'Drop In'],
    }[G.currentMove]
    return <div className="sk-surfboard-turn-context" role="status">
        <PlayerIcon playerId={Number(active.id)}/>
        <strong>{label}</strong>
        <small>{next}</small>
        {phase && <small className="sk-turn-context-phase">{intl.get('ui.hud.' + phase[0]).d(phase[1])}</small>}
    </div>
}

function SurfboardHudCore({ inventory, resources, actions }) {
    return <div className="sk-surfboard-core">
        <SurfboardDeck/>
        <div className="sk-surfboard-actions">{actions}</div>
        {resources}
        <div className="sk-surfboard-inventory">{inventory}</div>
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
                actions={<>{String(id) !== String(ctx.currentPlayer) && <TurnContext G={G} ctx={ctx} viewerId={id}/>}{children}</>}/>
        </div>
    }
    return <div className="sk-personal-dock r1-glass" role="group" aria-label="Player control dock">
        <PersonalResources G={G} ctx={ctx} controllers={controllers} viewerPlayerId={id} showCardCount={showCardCount}/>
        {inventory}
        {details}
        {children}
    </div>
}
