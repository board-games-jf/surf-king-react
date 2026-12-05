import React, { useMemo, useState } from 'react'
import PlayerControlDock from '../../../src/components/Board/PlayerControlDock'
import MatchHud from '../../../src/components/Board/MatchHud'
import PlayerSidebar from '../../../src/components/Board/PlayerSidebar'
import RoundStatus from '../../../src/components/Board/RoundStatus'
import { initialState } from '../fixtures/gameFixtures'
import { editionEnergyCap } from '../../../src/game/editionPresentation'
import './isolatedPlayerHud.css'

export default function HudPreview({ edition, numPlayers, waiting, roster, isolated = false, scenario = 'opening', section = isolated ? 'players' : 'all' }) {
    const [mode, setMode] = useState('3d')
    const { G, ctx } = useMemo(() => {
        const seed = initialState(edition, numPlayers)
        if (scenario === 'opening') return seed
        // Visual review snapshot, never a playable match or a new rule.
        const { G: original, ctx: context } = seed
        const current = original.order[1]
        const cap = editionEnergyCap(original)
        return {
            G: { ...original, turn: 2, completedInRound: 1,
                players: Object.fromEntries(original.order.map((id, slot) => [id, {
                    ...original.players[id], energy: [cap, Math.max(1, cap - 2), 0, 1][slot % 4],
                    ...(edition === 'classic' ? { played: slot === 0 } :
                        slot === 3 ? { activeCard: [{ Name: 'Amulet' }, { Name: 'Hang loose' }] } : {}),
                }])) },
            ctx: { ...context, currentPlayer: String(current) },
        }
    }, [edition, numPlayers, scenario])
    const viewer = waiting ? (scenario === 'opening' ? (Number(ctx.currentPlayer) + 1) % numPlayers : Number(G.order.find(id => String(id) !== String(ctx.currentPlayer)))) : Number(ctx.currentPlayer)
    const controllers = scenario === 'opening' ? undefined : Object.fromEntries(G.order.map((id, slot) => [id, Number(id) === viewer ? 'human' : ['easy', 'medium', 'hard'][slot % 3]]))
    const targets = scenario === 'targeting' && edition !== 'classic' ? [Number(G.order[0])] : []
    return <div className={(isolated ? 'sk-isolated-player-hud ' : '') + 'surf-match ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}>
        <div className={'r1-floating-hud' + (edition === 'classic' ? ' sk-classic-sidebar' : '')}>
            {roster && <MatchHud G={G} ctx={ctx} section={section} viewSettings={{mode, onChange:setMode}} round={<RoundStatus G={G} ctx={ctx}/>}
                players={<PlayerSidebar G={G} ctx={ctx} viewerPlayerId={viewer} controllers={controllers} targetPlayerIds={targets} onFocusPlayer={() => {}}/>}/>}
            {!isolated && <div className="r1-hud-dock">
                <PlayerControlDock G={G} ctx={ctx} viewerPlayerId={viewer}/>
            </div>}
        </div>
    </div>
}

