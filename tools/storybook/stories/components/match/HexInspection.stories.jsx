import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import ReviewApplicability from '../../../preview/ReviewApplicability'
import HexInspectorPreview from '../../../preview/HexInspectorPreview'

const supported = {
    move: ['dynamic', 'fixed', 'classic'],
    hazard: ['dynamic', 'fixed', 'classic'],
    mixed: ['dynamic', 'fixed'],
    full: ['dynamic', 'fixed'],
    protected: ['dynamic', 'fixed'],
    blocked: ['classic'],
    attack: ['classic'],
}

function HexInspectionReview({ scenario }) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={supported[scenario]}>
        <HexInspectorPreview key={edition + ':' + scenario} edition={edition} scenario={scenario}/>
    </ReviewApplicability>
}

export default { tags: ['autodocs'],
    title: 'Components/Match/Hex inspection', id: 'current-hex-inspection',
    component: HexInspectionReview,
    args: { scenario: 'move' },
    argTypes: {
        scenario: { control: false },
    },
    parameters: { docs: { description: { component:
        'Real shared HexInspector, real edition-specific availability queries and real adaptive placement. Curated public positions are review fixtures, not legal match checkpoints. Selecting an option is read-only; confirming records the option key without dispatching a move. The scenario selects an edition-specific public fixture; it is not the HexInspector API. Preserve readable options, disabled reasons, focus, accessible labels and contextual dismissal in both themes and constrained/spacious layouts. See Gameplay/Match for actual map interaction in 2D and 3D.' } } },
}

export const FreeMovement = { name: 'Free movement' }
export const Hazard = { name: 'Hazardous movement', args: { scenario: 'hazard' } }
export const Mixed = { name: 'Move or Drop In (R1)', args: { scenario: 'mixed' } }
export const Full = { name: 'Full hex (R1)', args: { scenario: 'full' } }
export const Protected = { name: 'Protected opponent (R1)', args: { scenario: 'protected' } }
export const Stone = { name: 'Blocking Stone (Classic)', args: { scenario: 'blocked' } }
export const FixedDice = { name: 'Fixed dice (Classic)', args: { scenario: 'attack' } }
