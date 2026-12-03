import React from 'react'
import PlayerControlDock from '../../../../src/components/Board/PlayerControlDock'
import HudPreview from '../../preview/HudPreview'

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
