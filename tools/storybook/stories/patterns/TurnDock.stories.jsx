import React from 'react'
import { useReviewMode } from '../../preview/ReviewTheme'
import ReviewApplicability from '../../preview/ReviewApplicability'
import TurnDockPreview from '../../preview/TurnDockPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

function TurnDockReview(args) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={args.postMovement ? ['dynamic', 'fixed'] : ['dynamic', 'fixed', 'classic']}>
        <CoastalGameSurface><TurnDockPreview key={[edition, args.energy, args.cardCount, args.waiting, args.postMovement].join(':')} {...args} edition={edition}/></CoastalGameSurface>
    </ReviewApplicability>
}

export default {
    title: 'Patterns/Turn dock', id: 'current-turn-dock',
    component: TurnDockReview,
    args: { energy: 3, cardCount: 2, waiting: false, postMovement: false },
    argTypes: {
        energy: { control: { type: 'range', min: 1, max: 5, step: 1 } },
        cardCount: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        waiting: { control: 'boolean' },
        postMovement: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Real edition-specific controls and personal dock, isolated for visual review. Opening turn preserves the selected edition's rules. The post-movement decision is R1-only. Hand disclosure and card inspection use real UI interactions; board commands are inert and resource overrides are visual fixtures, not legal match snapshots. Use Gameplay/Match for rule execution, Strategic Draft and real map rendering.' } } },
}

export const RoundOne = { name: 'Opening turn' }
export const EmptyHand = { name: 'Empty hand', args: { cardCount: 0 } }
export const FullHand = { name: 'Full hand', args: { cardCount: 5, energy: 5 } }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const PostMovement = { name: 'Post-movement decision (R1)', args: { postMovement: true, energy: 4 } }
