import React, { useState } from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Action, Panel } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Forms & Selection/Selection control', component: Action, tags: ['autodocs'], parameters: { docs: { description: { component: "A composition of shared secondary Action buttons for a small choice set. aria-pressed communicates the selection; the caller owns the selected value and group label. Do not copy button markup or use this pattern for long option lists. Use the dedicated participant controller for player seats." } } } }
function SelectionReview() {
    const [selected, setSelected] = useState('Friends')
    return <ReviewCanvas><Panel><h1>Selection control</h1><div className="sk-next-row" role="group" aria-label="Play preference">
        {['Friends','Bots'].map(value => <Action key={value} tone="secondary" aria-pressed={selected === value} onClick={() => setSelected(value)}>{value}</Action>)}
    </div><output aria-live="polite">Selected: {selected}</output></Panel></ReviewCanvas>
}
export const Interactive = { render: () => <SelectionReview/> }
