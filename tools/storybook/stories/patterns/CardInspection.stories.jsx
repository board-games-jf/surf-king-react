import React from 'react'
import InspectionPreview from '../../preview/InspectionPreview'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

export default {
    title: 'Patterns/Card inspection', id: 'current-card-inspection',
    render: (args) => <CoastalGameSurface><InspectionPreview key={args.edition + ':' + args.waiting} {...args}/></CoastalGameSurface>,
    args: { edition: 'dynamic', waiting: true },
    argTypes: { edition: { control: 'select', options: ['dynamic', 'fixed', 'classic'] }, waiting: { control: 'boolean' } },
    parameters: { docs: { description: { component: 'Inspect the actual viewer hand and edition-specific card information. Open Cards when waiting. Board commands are inert in this isolated preview.' } } },
}

export const DynamicWaiting = { name: 'Dynamic / waiting' }
export const FixedWaiting = { name: 'Fixed / waiting', args: { edition: 'fixed' } }
export const ClassicWaiting = { name: 'Classic / waiting', args: { edition: 'classic' } }
export const ClassicOpening = { name: 'Classic / opening phase', args: { edition: 'classic', waiting: false } }
