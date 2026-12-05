import React, { useState } from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Action, Panel } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Actions/Button', component: Action, tags: ['autodocs'], parameters: { docs: { description: { component: "Use Action for labeled primary, secondary, quiet or destructive commands. The native button supports disabled, selected (aria-pressed), keyboard focus and pointer activation. Supply an accessible name for icon-only actions; use HeaderAction for header icons and CloseButton for dismissals. A pending action is caller-owned; there is no built-in loading variant. The same source and semantic tokens are used by current screen candidates. Use the viewport and theme toolbar; long labels may wrap." } } } }
function VariantsReview() {
    const [notice, setNotice] = useState('No action yet')
    return <ReviewCanvas><Panel><h1>Button</h1><div className="sk-next-row">
        <Action onClick={() => setNotice('Primary selected')}>Play match <span aria-hidden="true">→</span></Action>
        <Action tone="secondary" onClick={() => setNotice('Secondary selected')}>Customize</Action>
        <Action tone="quiet" onClick={() => setNotice('Quiet selected')}>Back</Action>
        <Action tone="danger" onClick={() => setNotice('Destructive preview selected')}>Leave game</Action>
        <Action disabled>Coming soon</Action>
    </div><output aria-live="polite">{notice}</output></Panel></ReviewCanvas>
}
export const Variants = { render: () => <VariantsReview/> }
function ActionReview(args) {
    const [activations, setActivations] = useState(0)
    return <ReviewCanvas><Panel><Action {...args} onClick={() => setActivations(value => value + 1)}/><output aria-live="polite">Activations: {activations}</output></Panel></ReviewCanvas>
}
export const Interactive = { args: { tone: 'primary', children: 'Play match', disabled: false, 'aria-pressed': false }, argTypes: { tone: { control: 'select', options: ['primary','secondary','quiet','danger'] }, disabled: { control: 'boolean' }, 'aria-pressed': { control: 'boolean' }, children: { control: 'text' } }, render: args => <ActionReview {...args}/> }
