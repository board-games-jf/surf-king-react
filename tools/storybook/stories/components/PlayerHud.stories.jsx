import React from 'react'
import HudPreview from '../../preview/HudPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

function PlayerHudReview({ theme, ...args }) {
    return <CoastalGameSurface theme={theme}><HudPreview {...args}/></CoastalGameSurface>
}

export default {
    title: 'Components/Player HUD', id: 'current-player-hud',
    component: PlayerHudReview,
    args: { edition: 'dynamic', numPlayers: 4, waiting: false, roster: true, theme: 'light' },
    argTypes: {
        edition: { control: 'select', options: ['classic', 'fixed', 'dynamic'] },
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        waiting: { control: 'boolean' },
        roster: { control: 'boolean' },
        theme: { control: 'inline-radio', options: ['light', 'dark'] },
    },
    parameters: { docs: { description: { component:
        'Review the actual PlayerHud, RoundStatus, PlayerSidebar, PlayerControlDock and PersonalResources using real seeded initial state. The same components and coastal theme are used in playable Gameplay/Match stories. Viewer identity and turn initiative are deliberately independent. Camera focus is inert in this isolated story; use the playable match for interaction with the board. Existing gameplay labels are retained pending localization.' } } },
}

export const Active = { name: 'Dynamic / active viewer' }
export const Waiting = { name: 'Dynamic / waiting viewer', args: { waiting: true, theme: 'dark' } }
export const FixedActive = { name: 'Fixed / active viewer', args: { edition: 'fixed', theme: 'dark' } }
export const FixedWaiting = { name: 'Fixed / waiting viewer', args: { edition: 'fixed', waiting: true } }
export const ClassicActive = { name: 'Classic / active viewer', args: { edition: 'classic' } }
export const ClassicWaiting = { name: 'Classic / waiting viewer', args: { edition: 'classic', waiting: true, theme: 'dark' } }
export const SevenPlayers = { name: 'Seven players / compact roster', args: { numPlayers: 7 }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }
