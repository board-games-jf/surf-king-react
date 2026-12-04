import React from 'react'
import { useReviewMode } from '../../preview/ReviewTheme'
import HudPreview from '../../preview/HudPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

function PlayerHudReview(args) {
    const { edition } = useReviewMode()
    return <CoastalGameSurface><HudPreview key={edition} {...args} edition={edition}/></CoastalGameSurface>
}

export default {
    title: 'Components/Player HUD', id: 'current-player-hud',
    component: PlayerHudReview,
    args: { numPlayers: 4, waiting: false, roster: true },
    argTypes: {
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        waiting: { control: 'boolean' },
        roster: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Review the actual PlayerHud, RoundStatus, PlayerSidebar, PlayerControlDock; personal identity and energy are in the roster using real seeded initial state. The same components and coastal theme are used in playable Gameplay/Match stories. Viewer identity and turn initiative are deliberately independent. Camera focus is inert in this isolated story; use the playable match for interaction with the board. Existing gameplay labels are retained pending localization.' } } },
}

export const Active = { name: 'Active viewer' }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const SevenPlayers = { name: 'Seven players / compact roster', args: { numPlayers: 7 }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }
