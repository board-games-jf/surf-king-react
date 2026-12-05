import React from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Surfaces & Overlays/Panel', component: Panel, tags: ['autodocs'], parameters: { docs: { description: { component: "Use a shared semantic section for grouped content on a raised surface. Children and className are supported; screen context owns placement, heading hierarchy and width. A Panel is not a dialog, does not trap focus and does not create an overlay. Use the appropriate actual disclosure for modal behavior." } } } }
export const Example = { render: () => <ReviewCanvas><Panel><h1>Panel</h1><p>Grouped content uses the same surface, edge and spacing tokens as current screens.</p></Panel></ReviewCanvas> }
