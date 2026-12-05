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

export default {
    title: 'Components/Cards/Inspection', id: 'current-card-inspection',
    component: CardInspectionReview,
    args: { waiting: true },
    argTypes: { waiting: { control: false } },
    parameters: { docs: { description: { component: 'Inspect the actual viewer hand and edition-specific card information. Open Cards when waiting. Board commands are inert in this isolated preview.' } } },
}

export const Waiting = { name: 'Waiting for turn' }
export const ClassicOpening = { name: 'Opening phase (Classic)', args: { waiting: false } }
