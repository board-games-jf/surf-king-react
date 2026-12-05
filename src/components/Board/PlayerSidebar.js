import React, { useContext } from 'react'
import intl from 'react-intl-universal'
import { RosterExpandedContext } from './PlayerHud'
import PlayerEnergy from './PlayerEnergy'
import PlayerIcon from './PlayerIcon'
import { BotControls, BotIdentity, useBotHud } from './BotHud'
import { controllerFor, isBot, botLabel } from '../../game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { FeedbackIcon } from './r1FeedbackVisuals'
import { editionEnergyCap, editionWinner, editionRoundOrder } from '../../game/editionPresentation'
import { getPlayerHudStatus, getTurnPositionLabel, TURN_STATUS_LABELS } from './r1HudState'

export default function PlayerSidebar({ G, ctx, targetPlayerIds = [], onFocusPlayer, controllers, viewerPlayerId }) {
    const botHud = useBotHud()
    const expanded = useContext(RosterExpandedContext)
    const roundOrder = editionRoundOrder(G, ctx)
    const energyCap = editionEnergyCap(G)
    const winner = editionWinner(G)
    return (
        <>
            <div className="r1-round-order" aria-label="Round play order">
                {roundOrder.map(({ id, status }, slot) => {
                    const local = viewerPlayerId != null && String(id) === String(viewerPlayerId)
                    if (!expanded && !local && String(id) !== String(ctx.currentPlayer)) return null
                    const p = G.players[id]
                    const level = controllerFor(controllers, p.position)
                    const botStatus = isBot(level) && botHud?.activePlayerId === p.position ? botHud.status : null
                    const turnStatus = getPlayerHudStatus(roundOrder, slot)
                    const turnPosition = getTurnPositionLabel(slot)
                    // Keep the most relevant visible condition, but retain all
                    // recorded protections in the accessible description.
                    const conditions = [
                        winner === p.position ? 'Winner' : p.cellPosition >= 49 ? 'Finished' : p.energy === 0 ? 'Fallen' : '',
                        p.activeCard.some(c => c.Name === 'Amulet') ? 'Protected' : '',
                        p.activeCard.some(c => c.Name === 'Hang loose') ? 'Drop In shield' : '',
                    ].filter(Boolean)
                    const state = conditions[0] || ''
                    const target = targetPlayerIds.includes(p.position)
                    const targetLabel = target ? intl.get('ui.hud.attackTarget').d('Attack target') : ''
                    return (
                        <button
                            type="button"
                            key={p.position}
                            className="surf-hand r1-player-badge r1-glass"
                            style={{
                                '--r1-player-color': PLAYER_BOARD_COLORS[p.position % PLAYER_BOARD_COLORS.length],
                            }}
                            data-player-condition={state === 'Drop In shield' ? 'shielded' : state ? state.toLowerCase() : undefined}
                            data-current={status === 'now'}
                            data-viewer={local || undefined}
                            data-order-status={status}
                            data-turn-status={turnStatus}
                            data-attack-target={target}
                            aria-current={status === 'now' ? 'step' : undefined}
                            aria-label={
                                'Focus camera on Player ' +
                                (p.position + 1) +
                                ', ' +
                                p.energy +
                                ' of ' + energyCap + ' energy, ' +
                                p.cards.length +
                                ' cards, ' +
                                (status === 'now' ? 'current turn' : status === 'played' ? 'played' : TURN_STATUS_LABELS[turnStatus]) +
                                ', ' + turnPosition + ' in turn order' +
                                (conditions.length ? ', ' + conditions.join(', ') : '') +
                                (targetLabel ? ', ' + targetLabel : '') +
                                (isBot(level) ? ', ' + botLabel(level) : '') +
                                (botStatus ? ', ' + botStatus : '') +
                                (local ? ', ' + intl.get('ui.home.you').d('You') : '')
                            }
                            title={'Focus camera on Player ' + (p.position + 1) + ' · ' + (botStatus || TURN_STATUS_LABELS[turnStatus]) + ' · ' + turnPosition + (conditions.length ? ' · ' + conditions.join(' · ') : '') + (targetLabel ? ' · ' + targetLabel : '') + (isBot(level) ? ' · ' + botLabel(level) : '')}
                            onClick={() => onFocusPlayer(p.position)}
                        >
                            <span className="r1-sidebar-player-heading">
                                <PlayerIcon playerId={p.position} portrait>
                                    {target && <span hidden className="sk-roster-target-marker" title={targetLabel}><FeedbackIcon kind="target"/></span>}
                                </PlayerIcon>
                                <span className="r1-sidebar-player-copy">
                                    <strong><span className="sk-roster-player-name">Player {p.position + 1}</span>{local && <span className="sk-roster-you"><span className="sk-roster-separator"> · </span>{intl.get('ui.home.you').d('You')}</span>}</strong>
                                    {isBot(level) && <BotIdentity level={level} />}
                                    <small className="r1-sidebar-turn-label">{botStatus || TURN_STATUS_LABELS[turnStatus]}</small>
                                </span>
                                <span className="r1-sidebar-player-meta" aria-hidden="true">
                                    <span className="r1-sidebar-player-rank" title={TURN_STATUS_LABELS[turnStatus] + ' · ' + turnPosition}>
                                        <span className={status === 'played' ? 'r1-player-played' : 'r1-sidebar-status-icon'}>
                                            <FeedbackIcon kind={status === 'played' ? 'check' : status === 'now' ? 'active' : turnStatus === 'upNext' ? 'move' : 'clock'} />
                                        </span>
                                        <span className="r1-sidebar-turn-position">{turnPosition}</span>
                                    </span>
                                    <span className="r1-sidebar-hand-count" title={p.cards.length + ' cards in hand'}>
                                        <FeedbackIcon kind="cards" />
                                        {p.cards.length}
                                    </span>
                                </span>
                            </span>
                            <PlayerEnergy energy={p.energy} cap={energyCap} />
                            {state && (
                                <span className="r1-player-compact-state" aria-hidden="true" title={state}>
                                    <FeedbackIcon
                                        kind={
                                            state === 'Protected' ? 'shield' :
                                                state === 'Drop In shield' ? 'dropInShield' :
                                                state === 'Winner' ? 'crown' :
                                                state === 'Finished' ? 'flag' : 'warning'
                                        }
                                    />
                                    <span className="sk-roster-condition-label">{state}</span>
                                </span>
                            )}
                        </button>
                    )
                })}
            </div>
            {expanded && <BotControls />}
            {botHud && <span className="sk-bot-live-status" role="status">{botHud.activePlayerId != null ? 'Player ' + (botHud.activePlayerId + 1) + ' · ' + botHud.status : ''}</span>}
        </>
    )
}
