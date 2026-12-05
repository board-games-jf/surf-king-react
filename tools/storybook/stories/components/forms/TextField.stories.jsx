import React, { useState } from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel, TextField } from '../../../../../src/components/Board/CoastalPrimitives'

export default { title: 'Components/Forms & Selection/Text field', component: TextField, tags: ['autodocs'], parameters: { docs: { description: { component: "A native input wrapped in its visible label. Use for text entry, not selection. Supply localized label and placeholder, value/onChange or native defaultValue, maxLength and disabled as needed. The caller owns validation, error copy and input type. Label and input may grow with translated text; use the shared form style and keyboard focus." } } } }
function FieldReview(args) {
    const [nickname, setNickname] = useState('')
    return <ReviewCanvas><Panel><h1>Text field</h1><TextField {...args} value={nickname} onChange={event => setNickname(event.target.value)}/><output aria-live="polite">Nickname: {nickname}</output></Panel></ReviewCanvas>
}
export const Interactive = { args: { label: 'Nickname', placeholder: 'Choose a nickname', disabled: false }, render: args => <FieldReview {...args}/> }
