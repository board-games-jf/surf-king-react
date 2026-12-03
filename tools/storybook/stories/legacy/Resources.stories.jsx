import React, { useMemo } from 'react'
import PlayerControlDock from '../../../../src/components/Board/PlayerControlDock'
import PlayerHud from '../../../../src/components/Board/PlayerHud'
import PlayerSidebar from '../../../../src/components/Board/PlayerSidebar'
import RoundStatus from '../../../../src/components/Board/RoundStatus'
import { initialState } from '../../fixtures/gameFixtures'

function HudPreview({ edition, numPlayers, waiting, roster }) {
    const { G, ctx } = useMemo(() => initialState(edition, numPlayers), [edition, numPlayers])
    const viewer = waiting ? (Number(ctx.currentPlayer) + 1) % numPlayers : Number(ctx.currentPlayer)
    return <div className={'surf-match ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}>
        <div className={'r1-floating-hud' + (edition === 'classic' ? ' sk-classic-sidebar' : '')}>
            {roster && <PlayerHud G={G} ctx={ctx} round={<RoundStatus G={G} ctx={ctx}/>}
                players={<PlayerSidebar G={G} ctx={ctx} onFocusPlayer={() => {}}/>}/>}
            <div className="r1-hud-dock">
                <PlayerControlDock G={G} ctx={ctx} viewerPlayerId={viewer}/>
            </div>
        </div>
    </div>
}

export default {
    title: 'Legacy/Gameplay/Player HUD', id: 'components-player-hud',
    component: PlayerControlDock,
    render: args => <HudPreview {...args}/>,
    args: { edition: 'dynamic', numPlayers: 4, waiting: false, roster: false },
    argTypes: {
        edition: { control: 'select', options: ['classic', 'fixed', 'dynamic'] },
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        waiting: { control: 'boolean' }, roster: { control: 'boolean' },
    },
    parameters: { docs: { description: { component: 'Resource and roster components isolated from the game board. Camera focus requires a full match story.' } } },
}

export const Active = { name: 'Active viewer' }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const Classic = { name: 'Classic resources', args: { edition: 'classic' } }
export const SevenPlayerRoster = { name: 'Seven player roster', args: { roster: true, numPlayers: 7 } }
