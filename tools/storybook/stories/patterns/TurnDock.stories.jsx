import React from 'react'
import { useReviewMode } from '../../preview/ReviewTheme'
import ReviewApplicability from '../../preview/ReviewApplicability'
import TurnDockPreview from '../../preview/TurnDockPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

function TurnDockReview(args) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={args.postMovement || args.recovery ? ['dynamic', 'fixed'] : ['dynamic', 'fixed', 'classic']}>
        <CoastalGameSurface><TurnDockPreview key={[edition, args.energy, args.cardCount, args.waiting, args.postMovement, args.recovery].join(':')} {...args} edition={edition}/></CoastalGameSurface>
    </ReviewApplicability>
}

export default {
    title: 'Patterns/Surfboard HUD', id: 'current-turn-dock',
    component: TurnDockReview,
    args: { energy: 3, cardCount: 2, waiting: false, postMovement: false, recovery: false },
    argTypes: {
        energy: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        cardCount: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        waiting: { control: 'boolean' },
        postMovement: { control: 'boolean' },
        recovery: { control: false },
    },
    parameters: { docs: { description: { component:
        'The actual surfboard HUD and edition-specific controls, isolated for visual review. Each story shows a distinct disclosure or turn state; use the global theme, mode and viewport controls. Opening turn preserves the selected edition rules. The post-movement decision is R1-only. Hand disclosure and card inspection use real UI interactions; board commands are inert and resource overrides are visual fixtures, not legal match snapshots. Use Gameplay/Match for rule execution, Strategic Draft and real map rendering.' } } },
}

export const RoundOne = { name: 'Opening turn' }
export const EmptyHand = { name: 'Empty hand', args: { cardCount: 0 } }
export const FullHand = { name: 'Full hand', args: { cardCount: 5, energy: 5 } }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }
export const PostMovement = { name: 'Post-movement decision (R1)', args: { postMovement: true, energy: 4 } }

// Set review entry states using the real controls, never a duplicated hand.
async function clickWhenReady(canvas, selector, done) {
    for (let attempt = 0; attempt < 120; attempt++) {
        if (done && canvas.querySelector(done)) return
        const button = canvas.querySelector(selector)
        if (button && !button.disabled) { button.click(); return }
        await new Promise(resolve => setTimeout(resolve, 25))
    }
    throw new Error('Review control was not available: ' + selector)
}
export const WaitingHandOpen = {
    name: 'Waiting / hand open', args: { waiting: true },
    play: async ({ canvasElement }) => {
        await clickWhenReady(canvasElement, '.sk-viewer-hand-toggle[aria-expanded="false"]', '.sk-viewer-hand-toggle[aria-expanded="true"]')
    },
}
export const WaitingCardDetail = {
    name: 'Waiting / card detail', args: { waiting: true },
    play: async ({ canvasElement }) => {
        await clickWhenReady(canvasElement, '.sk-viewer-hand-toggle[aria-expanded="false"]', '.sk-viewer-hand-toggle[aria-expanded="true"]')
        await clickWhenReady(canvasElement, '.sk-viewer-hand button[aria-label^="Inspect "]')
    },
}
export const ActiveHandCollapsed = {
    name: 'Active / hand collapsed (R1)',
    render: args => <ReviewApplicability editions={['dynamic', 'fixed']}><TurnDockReview {...args}/></ReviewApplicability>,
    play: async ({ canvasElement, globals }) => {
        if (globals.surfKingMode === 'classic') return
        await clickWhenReady(canvasElement, '.sk-personal-dock .r1-hand-toggle[aria-expanded="true"]', '.sk-personal-dock .r1-hand-toggle[aria-expanded="false"]')
    },
}

export const Recovery = { name: 'Recovery (R1)', args: { recovery: true, energy: 0, cardCount: 5 } }
