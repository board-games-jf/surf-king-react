import React, { useState } from 'react'
import { Panel, ReviewCanvas } from '../../../preview/CoastalComponents'
import { ControllerCarousel } from '../../../../../src/pages/LocalPage/PlayerControllerPicker'
function ControllerCarouselDemo() {
    const [value, setValue] = useState('hard')
    return <ReviewCanvas><Panel>
        <h2>Participant controller</h2>
        <div className="sk-controller-review-width" style={{ width: "100%", maxWidth: 720 }}><ControllerCarousel value={value} onChange={setValue} label="Player 2"/></div>
        <ControllerCarousel value="human" disabled onChange={() => {}} label="Locked seat"/>
    </Panel></ReviewCanvas>
}

export default { title: 'Components/Forms & Selection/Participant controller', id: 'components-participant-controller', component: ControllerCarousel, tags: ['autodocs'], parameters: { docs: { description: { component: "Use the real ControllerCarousel for assigning a human or bot difficulty to a seat. Controlled value/onChange, accessible label and disabled state are shared with setup. Direct selection and responsive horizontal layout retain all options; the story is not a match setup command." } } } }
export const ParticipantController = { name: 'Responsive chooser', render: () => <ControllerCarouselDemo/> }
