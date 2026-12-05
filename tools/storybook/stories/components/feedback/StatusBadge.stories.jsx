import React from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel, StatusBadge } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Feedback/Status badge', component: StatusBadge, tags: ['autodocs'], parameters: { docs: { description: { component: "Use a compact text badge for a short visible status. alert adds the existing emphasis treatment, not an ARIA alert or a new semantic state. Supply localized text; never communicate readiness or connection by color alone. Contexts may provide data-ready for their own layout and styling." } } } }
export const Variants = { render: () => <ReviewCanvas><Panel><h1>Status badge</h1><div className="sk-next-row"><StatusBadge>Ready</StatusBadge><StatusBadge>Waiting</StatusBadge><StatusBadge alert>Reconnecting</StatusBadge></div></Panel></ReviewCanvas> }
