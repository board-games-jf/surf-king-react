import React from 'react'
import PlayerIcon from './PlayerIcon'
import PlayerEnergy from './PlayerEnergy'
import { FeedbackIcon } from './r1FeedbackVisuals'
import { editionEnergyCap } from '../../game/editionPresentation'
import { resolveLocalViewerSeat } from '../../game/viewerSeat'

export function PersonalCardCount({ count }) {
    return <span className="sk-personal-cards" aria-hidden="true"><FeedbackIcon kind="cards"/>{count}</span>
}

export default function PersonalResources({ G, ctx, controllers, viewerPlayerId, showCardCount = true }) {
    const id = viewerPlayerId === undefined ? resolveLocalViewerSeat(G, ctx, controllers) : viewerPlayerId
    const player = id == null ? null : G.players[id]
    if (!player) return null
    const cap = editionEnergyCap(G)
    const active = String(id) === String(ctx.currentPlayer)
    return <div className="sk-personal-resources" data-turn-active={active} role="group"
        aria-label={'Your resources: Player ' + (Number(id) + 1) + ', ' + player.energy + ' of ' + cap + ' energy, ' + player.cards.length + ' cards'}>
        <PlayerIcon playerId={Number(id)}/>
        <span className="sk-personal-copy"><strong>You<span className="sk-personal-player-label"> · Player {Number(id) + 1}</span></strong>
            <small>{active ? 'Your turn' : <>Waiting<span className="sk-personal-status-extra"> for your turn</span></>}</small></span>
        <PlayerEnergy energy={player.energy} cap={cap} density="auto"/>
        {showCardCount && <PersonalCardCount count={player.cards.length}/>}
    </div>
}
