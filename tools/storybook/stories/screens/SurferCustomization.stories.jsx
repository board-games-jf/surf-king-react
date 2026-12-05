import React from 'react'
import StudioReview from '../../preview/StudioReview'

export default { title: 'Screens/Local/Surfer customization', component: StudioReview,
    parameters: { layout: 'fullscreen', docs: { description: { component: 'The real local-player appearance editor without technical free-joint controls. The approved athlete assets, board choices, preset poses and save semantics are shared with Assets & Studio. Review storage is in-memory; the existing board preview link remains until route migration is verified. Current creator styling is unchanged.' } } },
    render: () => <StudioReview initialPath="/customize" technicalReview={false}/> }
export const Customize = { name: 'Customize surfer' }
