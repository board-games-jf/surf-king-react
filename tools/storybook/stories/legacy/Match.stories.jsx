import React from 'react'
import LocalHistoryGame from '../../../../src/pages/LocalPage/LocalHistoryGame'
import { SOLO_EXAMPLE } from '../../../../src/game/bots/controllers'
import { games } from '../../fixtures/gameFixtures'

function Match({ edition, numPlayers, view, bots }) {
    const controllers = bots ? Array.from({ length: numPlayers }, (_, id) =>
        id === 0 ? 'human' : SOLO_EXAMPLE[1 + ((id - 1) % 3)]) : undefined
    return <LocalHistoryGame key={[edition, numPlayers, view, bots].join(':')}
        gameDefinition={games[edition]} numPlayers={numPlayers}
        initialViewMode={view} controllers={controllers}/>
}

export default {
    title: 'Legacy/Gameplay/Match', id: 'gameplay-match',
    component: Match,
    args: { edition: 'dynamic', numPlayers: 2, view: '2d', bots: false },
    argTypes: {
        edition: { control: 'select', options: Object.keys(games) },
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        view: { control: 'inline-radio', options: ['2d', '3d'] },
        bots: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Real local matches with seeded setup. Change Controls or remount the story to reset. Strategic Draft uses the existing draft screen; the selected renderer takes effect after the last starting position is assigned. No live match is modified.' } } },
}

export const Classic2D = { name: 'Classic / 2D', args: { edition: 'classic' } }
export const Classic3D = { name: 'Classic / 3D', args: { edition: 'classic', view: '3d' } }
export const Fixed2D = { name: 'Fixed / 2D', args: { edition: 'fixed' } }
export const Fixed3D = { name: 'Fixed / 3D', args: { edition: 'fixed', view: '3d' } }
export const DynamicRandom2D = { name: 'Dynamic Random / 2D' }
export const DynamicRandom3D = { name: 'Dynamic Random / 3D', args: { view: '3d' } }
export const DynamicDraft2D = { name: 'Dynamic Draft / 2D after setup', args: { edition: 'draft', numPlayers: 4 } }
export const DynamicDraft3D = { name: 'Dynamic Draft / 3D after setup', args: { edition: 'draft', numPlayers: 4, view: '3d' } }
export const SevenPlayers = { name: 'Seven players / narrow HUD', args: { numPlayers: 7 }, parameters: { viewport: { defaultViewport: 'mobile' } } }
export const SoloWithBots = { name: 'Solo with bots', args: { numPlayers: 4, bots: true } }
