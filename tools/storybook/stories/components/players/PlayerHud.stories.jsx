import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import HudPreview from '../../../preview/HudPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'
import ReviewApplicability from '../../../preview/ReviewApplicability'

function PlayerHudReview(args) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={args.scenario === 'targeting' ? ['dynamic', 'fixed'] : ['classic', 'dynamic', 'fixed']}><CoastalGameSurface><HudPreview isolated key={[edition, args.numPlayers, args.waiting, args.scenario].join(':')} {...args} edition={edition}/></CoastalGameSurface></ReviewApplicability>
}

export default { tags: ['autodocs'],
    title: 'Components/Players/Player HUD', id: 'current-player-hud',
    component: PlayerHudReview,
    args: { numPlayers: 4, waiting: false, roster: true },
    argTypes: {
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        waiting: { control: 'boolean' },
        roster: { control: false },
        scenario: { control: 'select', options: ['opening', 'mixed', 'targeting'] },
    },
    parameters: { docs: { description: { component:
        'Review only PlayerHud and PlayerSidebar. Match Status and Match Utilities have separate stories. The surfboard commands are reviewed separately. Personal identity, energy, cards and initiative are independent; mixed states are explicitly visual fixtures. The same components and coastal theme are used in playable Gameplay/Match stories. Viewer identity and turn initiative are deliberately independent. Camera focus is inert in this isolated story; use the playable match for interaction with the board. Scenario inputs describe the review fixture, not the production API. Preserve readable identity/initiative and accessible focus/target controls in both themes and with 2–7 players. Existing gameplay labels are retained pending localization.' } } },
}

export const Active = { name: 'Active viewer' }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const SevenPlayers = { name: 'Seven players / compact roster', args: { numPlayers: 7 }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }

export const MixedStates = { name: 'Roster / mixed states', args: { numPlayers: 4, waiting: true, scenario: 'mixed' } }
export const AttackTargets = { name: 'Roster / attack target (R1)', args: { numPlayers: 4, scenario: 'targeting' } }
