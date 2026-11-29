import React from 'react'
import { HexGrid } from '../../components/HexGrid'
import { hexNumber } from '../../map/layout/hexNumber'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import PlayerIcon from '../../components/Board/PlayerIcon'
import { BotControls, BotIdentity, useBotHud } from '../../components/Board/BotHud'
import { controllerFor, isBot } from '../../game/bots/controllers'
import './MatchSetup.css'

export default function DraftBoard({ G, moves, readOnly = false, preview = readOnly, controllers }) {
    const botHud = useBotHud()
    const { available, remainingPlayers } = G.draft
    const chooser = remainingPlayers[0]
    const botChoosing = isBot(controllerFor(controllers, chooser))
    const botStatus = botChoosing && botHud?.activePlayerId === chooser ? botHud.status : null
    const players = Object.values(G.players)
    const pick = id => { if (!readOnly && available.includes(id)) moves.chooseStart(id) }
    return <main className="sk-draft-screen">
        <div className="sk-draft-layout">
            <section className="sk-draft-map" aria-label="Starting positions map">
                <HexGrid activeCellIds={G.activeCellIds}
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
                        if (G.cells[id].obstacle) return <text x="200" y="180" textAnchor="middle" fontSize="36" fontWeight="700" fill="#fff4cf">SHARK</text>
                        if (id >= 49) return <text x="200" y="180" textAnchor="middle" fontSize="38" fontWeight="700" fill="#fff4cf">FINISH</text>
                        return null
                    }}
                    onHexClick={cell => pick(cell.position)}/>
            </section>
            <section className="sk-setup-panel sk-draft-panel" aria-label="Strategic Draft">
                <h1>Strategic Draft</h1>
                <p>Choose in reverse turn order. The first surfer to play receives the final remaining position.</p>
                <div className="sk-draft-order" aria-label="Draft order">
                    {G.order.slice().reverse().map(id => <span key={id} data-current={id === chooser}>
                        <PlayerIcon playerId={id}/>{isBot(controllerFor(controllers, id)) && <BotIdentity level={controllerFor(controllers, id)} />}{remainingPlayers.includes(id) ? id === chooser ? botStatus || 'Choosing' : id === G.order[0] ? 'Auto' : 'Waiting' : 'Ready'}
                    </span>)}
                    <BotControls />
                </div>
                <p role="status"><strong>Player {chooser + 1}</strong> · {botChoosing ? botStatus || 'Choosing' : 'Choose a highlighted hex'} ({G.order.length - remainingPlayers.length + 1}/{G.order.length - 1})</p>
                <div className="sk-draft-targets" role="group" aria-label="Available starting hexes">
                    {available.map(id => <button type="button" key={id} disabled={readOnly} onClick={() => pick(id)}>Hex {hexNumber(id, G.activeCellIds)}</button>)}
                </div>
                <p className="sk-setup-caption">Normal turn order begins after setup. No cards are revealed during the draft.</p>
                {preview && <p className="sk-setup-caption">Historical preview · Read only</p>}
            </section>
        </div>
    </main>
}
