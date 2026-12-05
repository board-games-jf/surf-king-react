import React from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel, Notice } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Feedback/Notice', component: Notice, tags: ['autodocs'], parameters: { docs: { description: { component: "Use for contextual information, warnings or feedback that require more text than a badge. Set as to div or p according to content and add role=status when changes need polite announcements. The caller owns urgency, copy, dismissal and behavior. Do not substitute notices for actual modal confirmation." } } } }
export const Example = { render: () => <ReviewCanvas><Panel><h1>Notice</h1><Notice role="status">Your connection was interrupted. Game actions remain unavailable.</Notice></Panel></ReviewCanvas> }
