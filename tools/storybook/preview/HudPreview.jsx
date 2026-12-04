import React, { useMemo } from 'react'
import PlayerControlDock from '../../../src/components/Board/PlayerControlDock'
import PlayerHud from '../../../src/components/Board/PlayerHud'
import PlayerSidebar from '../../../src/components/Board/PlayerSidebar'
import RoundStatus from '../../../src/components/Board/RoundStatus'
import { initialState } from '../fixtures/gameFixtures'

export default function HudPreview({ edition, numPlayers, waiting, roster }) {
    const { G, ctx } = useMemo(() => initialState(edition, numPlayers), [edition, numPlayers])
    const viewer = waiting ? (Number(ctx.currentPlayer) + 1) % numPlayers : Number(ctx.currentPlayer)
    return <div className={'surf-match ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}>
        <div className={'r1-floating-hud' + (edition === 'classic' ? ' sk-classic-sidebar' : '')}>
            {roster && <PlayerHud G={G} ctx={ctx} round={<RoundStatus G={G} ctx={ctx}/>}
                players={<PlayerSidebar G={G} ctx={ctx} viewerPlayerId={viewer} onFocusPlayer={() => {}}/>}/>}
            <div className="r1-hud-dock">
                <PlayerControlDock G={G} ctx={ctx} viewerPlayerId={viewer}/>
            </div>
        </div>
    </div>
}

