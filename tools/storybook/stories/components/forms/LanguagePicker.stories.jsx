import React, { useState } from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { Panel } from '../../../../../src/components/Board/CoastalPrimitives'
import LanguagePicker from '../../../../../src/components/Board/CoastalLanguagePicker'

export default { title: 'Components/Forms & Selection/Language picker', component: LanguagePicker, tags: ['autodocs'], parameters: { docs: { description: { component: "Shared native select for the five supported locales. Regional flag and chevron are decorative; the accessible menu uses full language autonyms. Supply locale, onChange, localized label and disabled while switching. The caller owns persistence and locale initialization; the story only changes the selected value. Verify stable trigger width in both themes and narrow layouts." } } } }
function PickerReview(args) {
    const [locale, setLocale] = useState('en')
    return <ReviewCanvas><Panel><h1>Language picker</h1><div className="sk-next-row"><LanguagePicker {...args} locale={locale} onChange={setLocale}/><output aria-live="polite">{locale}</output></div></Panel></ReviewCanvas>
}
export const Interactive = { args: { label: 'Language', disabled: false }, render: args => <PickerReview {...args}/> }
