import React, { useContext } from 'react'
import { Action, Notice } from '../../components/Board/CoastalPrimitives'
import { useSurfboardHud } from '../../components/Board/PlayerControlDock'
import { MatchPreferencesContext } from '../../components/Board/MatchUtilities'
import { englishSetupText, setupText, localHomeText } from './setupText'
import './DraftBoard.css'
import { HexGrid } from '../../components/HexGrid'
import { hexNumber } from '../../map/layout/hexNumber'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import PlayerIcon from '../../components/Board/PlayerIcon'
import { BotControls, BotIdentity, useBotHud } from '../../components/Board/BotHud'
import { controllerFor, isBot } from '../../game/bots/controllers'
import './MatchSetup.css'

export default function DraftBoard({ G, moves, readOnly = false, preview = readOnly, controllers }) {
    const current = useSurfboardHud()
    // Subscribe to the shared preferences so language changes update this mounted draft.
    useContext(MatchPreferencesContext)
    const t = current ? setupText : englishSetupText
    const TargetAction = current ? Action : LegacyTarget
    const botHud = useBotHud()
    const { available, remainingPlayers } = G.draft
    const chooser = remainingPlayers[0]
    const botChoosing = isBot(controllerFor(controllers, chooser))
    const botStatus = botChoosing && botHud?.activePlayerId === chooser ? botHud.status : null
    const statusKey = { Paused: 'draftPaused', 'Thinking...': 'draftThinking', 'Action failed': 'draftFailed', Animating: 'draftAnimating', 'Drop In': 'draftDropIn' }[botStatus]
    const choosing = botStatus ? current && statusKey ? t(statusKey) : botStatus : t('draftChoosing')
    const playerName = id => current ? localHomeText('player', { number: id + 1 }) : 'Player ' + (id + 1)
    const hexLabel = id => t('draftHex', { number: hexNumber(id, G.activeCellIds) })
    const stateLabel = id => remainingPlayers.includes(id) ? id === chooser ? choosing : id === G.order[0] ? t('draftAuto') : t('draftWaiting') : t('draftReady')
    const headingStatus = botChoosing ? choosing : current && readOnly ? t('draftReadOnly') : t('draftChoose')
    const players = Object.values(G.players)
    const pick = id => { if (!readOnly && available.includes(id)) moves.chooseStart(id) }
    return <main className={"sk-draft-screen" + (current ? " sk-draft-current" : "")}>
        <div className="sk-draft-layout">
            <section className="sk-draft-map" aria-label={t("draftMap")}>
                <HexGrid activeCellIds={G.activeCellIds}
                    cellLabel={current ? id => hexLabel(id) + (id >= 49 ? " · " + t("draftFinish") : "") : undefined}
                    cellProps={id => ({
                        style: { fill: id >= 49 ? '#c9a45a' : G.cells[id].obstacle ? '#306d81' : id < 7 ? '#368c93' : '#28778f',
                            cursor: !readOnly && available.includes(id) ? 'pointer' : 'default' },
                        highlight: available.includes(id) ? { color: '#ffe18a', kind: 'move' } : undefined,
                    })}
                    renderCell={id => {
                        const player = players.find(p => p.cellPosition === id)
                        if (player) return <g><circle cx="200" cy="155" r="68" fill={PLAYER_BOARD_COLORS[player.position]} stroke="#fff4cf" strokeWidth="8"/>
                            <text x="200" y="180" textAnchor="middle" fontSize="66" fontWeight="800" fill="#173d36">{player.position + 1}</text></g>
                        if (available.includes(id)) return <text x="200" y="180" textAnchor="middle" fontSize="55" fontWeight="800" fill="#fff4cf">+</text>
                        if (G.cells[id].obstacle) return <text x="200" y="180" textAnchor="middle" fontSize="36" fontWeight="700" fill="#fff4cf">{t("draftShark")}</text>
                        if (id >= 49) return <text x="200" y="180" textAnchor="middle" fontSize="38" fontWeight="700" fill="#fff4cf">{t("draftFinish")}</text>
                        return null
                    }}
                    onHexClick={cell => pick(cell.position)}/>
            </section>
            <section className="sk-setup-panel sk-draft-panel" aria-label={t("draft")}>
                <h1>{t("draft")}</h1>
                <p>{t("draftIntro")}</p>
                <div className="sk-draft-order" role="group" aria-label={t("draftOrder")}>
                    {G.order.slice().reverse().map(id => <span key={id} data-current={id === chooser} aria-current={id === chooser ? "step" : undefined} aria-label={playerName(id) + " · " + stateLabel(id)}>
                        <PlayerIcon playerId={id}/>{isBot(controllerFor(controllers, id)) && <BotIdentity level={controllerFor(controllers, id)} text={current ? localHomeText : undefined}/>}{stateLabel(id)}
                    </span>)}
                    <BotControls text={current ? t : undefined}/>
                </div>
                <Notice as="p" className={current ? 'sk-next-notice sk-draft-status' : undefined} role="status"><strong>{playerName(chooser)}</strong> · {headingStatus} ({G.order.length - remainingPlayers.length + 1}/{G.order.length - 1})</Notice>
                <div className="sk-draft-targets" role="group" aria-label={t("draftTargets")}>
                    {available.map(id => <TargetAction tone="secondary" key={id} disabled={readOnly} onClick={() => pick(id)}>{hexLabel(id)}</TargetAction>)}
                </div>
                <p className="sk-setup-caption">{t("draftPrivacy")}</p>
                {preview && <p className="sk-setup-caption">{t("draftPreview")}</p>}
            </section>
        </div>
    </main>
}

function LegacyTarget({ tone, ...props }) { return <button type="button" {...props}/> }
