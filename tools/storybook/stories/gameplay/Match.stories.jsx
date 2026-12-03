import React from 'react'
import PlayableMatch from '../../preview/PlayableMatch'
import { games } from '../../fixtures/gameFixtures'
import '../../preview/coastalDirection.css'
import '../../preview/coastalGameplay.css'

// Theme is presentation-only: switching it never remounts the live local match.
function CoastalMatch({ theme, ...args }) {
    return <div className="sk-next-match" data-theme={theme}>
        <PlayableMatch {...args}/>
    </div>
}

export default {
    title: 'Gameplay/Match', id: 'current-gameplay-match',
    component: CoastalMatch,
    args: { edition: 'dynamic', numPlayers: 4, view: '3d', bots: false, theme: 'light' },
    argTypes: {
        edition: { control: 'select', options: Object.keys(games) },
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        view: { control: 'inline-radio', options: ['2d', '3d'] },
        bots: { control: 'boolean' },
        theme: { control: 'inline-radio', options: ['light', 'dark'] },
    },
    parameters: { docs: { description: { component:
        'First current gameplay composition: the real local session, map, roster, personal dock, cards and tools, with scoped coastal chrome. Use Controls for themes, player count and edition. The draft is the existing 2D setup; the renderer applies after setup. Legacy remains available for comparison. Detailed feedback, inspection, localization and results are follow-up design work; this does not connect to a live online room.' } } },
}

export const DynamicRandom3D = { name: 'Dynamic Random / 3D' }
export const DynamicRandom2D = { name: 'Dynamic Random / 2D', args: { view: '2d' } }
export const Fixed3D = { name: 'Fixed / 3D', args: { edition: 'fixed', theme: 'dark' } }
export const Fixed2D = { name: 'Fixed / 2D', args: { edition: 'fixed', view: '2d' } }
export const Classic3D = { name: 'Classic / 3D', args: { edition: 'classic' } }
export const Classic2D = { name: 'Classic / 2D', args: { edition: 'classic', view: '2d', theme: 'dark' } }
export const DynamicDraft3D = { name: 'Dynamic Draft / 3D after setup', args: { edition: 'draft', theme: 'dark' } }
export const DynamicDraft2D = { name: 'Dynamic Draft / 2D after setup', args: { edition: 'draft', view: '2d' } }
export const SevenPlayers = { name: 'Seven players / compact roster', args: { numPlayers: 7, view: '2d' }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }
export const SoloWithBots = { name: 'Solo with bots', args: { bots: true, theme: 'dark' } }
