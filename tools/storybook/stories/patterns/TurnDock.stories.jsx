import React from 'react'
import R1Controls from '../../../../src/components/Board/R1Controls'
import TurnDockPreview from '../../preview/TurnDockPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

export default {
    title: 'Patterns/Turn dock', id: 'current-turn-dock',
    component: R1Controls,
    render: ({ theme, ...args }) => <CoastalGameSurface theme={theme}><TurnDockPreview key={[args.edition, args.energy, args.cardCount, args.waiting, args.postMovement].join(':')} {...args}/></CoastalGameSurface>,
    args: { theme: 'light', edition: 'dynamic', energy: 3, cardCount: 2, waiting: false, postMovement: false },
    argTypes: { theme: { control: 'inline-radio', options: ['light', 'dark'] },
        edition: { control: 'inline-radio', options: ['dynamic', 'fixed'] },
        energy: { control: { type: 'range', min: 1, max: 5, step: 1 } },
        cardCount: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        waiting: { control: 'boolean' },
        postMovement: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Full production R1 HUD and personal dock, isolated for visual review. Round one shows Cards, disabled Drop In and movement guidance together. Hand disclosure and card inspection use real UI interactions; board commands are inert and resource overrides are visual fixtures, not legal match snapshots. Use Gameplay/Match for rule execution, Classic, Strategic Draft and real map rendering.' } } },
}

export const RoundOne = { name: 'Round one' }
export const FixedRoundOne = { name: 'Fixed round one', args: { edition: 'fixed', theme: 'dark' } }
export const EmptyHand = { name: 'Empty hand', args: { cardCount: 0 } }
export const FullHand = { name: 'Full hand', args: { cardCount: 5, energy: 5 } }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true, theme: 'dark' } }

export const PostMovement = { name: 'Post movement / Dynamic', args: { postMovement: true, energy: 4 } }
export const FixedPostMovement = { name: 'Post movement / Fixed', args: { edition: 'fixed', postMovement: true, energy: 4, theme: 'dark' } }
