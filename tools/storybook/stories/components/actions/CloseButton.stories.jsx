import React, { useState } from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel } from '../../../../../src/components/Board/CoastalPrimitives'
import CloseButton from '../../../../../src/components/Board/CloseButton'

export default { title: 'Components/Actions/Close button', component: CloseButton, tags: ['autodocs'], parameters: { docs: { description: { component: "Use the actual shared CloseButton only for dismissing a panel or disclosure. Its 44px target and 18px icon remain stable; rest is transparent, hover applies only to fine pointers, pressed feedback works with mouse and touch, and keyboard focus is separate. Supply the localized accessible label and onClick; disabled prevents activation. Containers own placement. Touch cancellation must not dismiss." } } } }
function CloseReview() {
    const [dismissals, setDismissals] = useState(0)
    return <ReviewCanvas><Panel><h1>Close button</h1><div className="sk-next-row" data-close-review>
        <CloseButton label="Close example" onClick={() => setDismissals(value => value + 1)}/>
        <CloseButton label="Disabled close example" disabled onClick={() => setDismissals(value => value + 1)}/>
        <output aria-live="polite">Dismissals: {dismissals}</output>
    </div></Panel></ReviewCanvas>
}
export const Interactive = { render: () => <CloseReview/> }
