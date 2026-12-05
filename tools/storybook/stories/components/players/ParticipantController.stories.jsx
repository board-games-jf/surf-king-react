import React, { useState } from 'react'
import { Panel, Shell } from '../../../preview/CoastalComponents'
import { ControllerCarousel } from '../../../../../src/pages/LocalPage/PlayerControllerPicker'
function ControllerCarouselDemo() {
    const [value, setValue] = useState('hard')
    return <Shell><main className="sk-next-content"><Panel>
        <h2>Participant controller</h2>
        <div className="sk-controller-review-width" style={{ width: "100%", maxWidth: 720 }}><ControllerCarousel value={value} onChange={setValue} label="Player 2"/></div>
        <ControllerCarousel value="human" disabled onChange={() => {}} label="Locked seat"/>
    </Panel></main></Shell>
}

export default { title: 'Components/Players/Participant controller', id: 'components-participant-controller' }
export const ParticipantController = { name: 'Responsive chooser', render: () => <ControllerCarouselDemo/> }
