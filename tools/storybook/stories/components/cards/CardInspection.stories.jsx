import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import ReviewApplicability from '../../../preview/ReviewApplicability'
import InspectionPreview from '../../../preview/InspectionPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'

function CardInspectionReview({ waiting }) {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={waiting ? ['dynamic', 'fixed', 'classic'] : ['classic']}>
        <CoastalGameSurface><InspectionPreview key={edition + ':' + waiting} edition={edition} waiting={waiting}/></CoastalGameSurface>
    </ReviewApplicability>
}

export default { tags: ['autodocs'],
    title: 'Components/Cards/Inspection', id: 'current-card-inspection',
    component: CardInspectionReview,
    args: { waiting: true },
    argTypes: { waiting: { control: false } },
    parameters: { docs: { description: { component: 'Use the real viewer-hand disclosure and edition-specific card information, including inspection during a waiting turn. Open Cards when waiting. Waiting and Classic opening are distinct rule contexts. Preserve accessible labels, keyboard navigation, disabled versus inspectable distinctions, contextual close and focus. Review both themes and constrained/spacious layouts. The waiting argument selects a fixture, not the production component API. Board commands are inert; use Gameplay/Match for actual action dispatch.' } } },
}

export const Waiting = { name: 'Waiting for turn' }
export const ClassicOpening = { name: 'Opening phase (Classic)', args: { waiting: false } }
