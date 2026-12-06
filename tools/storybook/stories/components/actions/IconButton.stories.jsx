import React from 'react'
import { ReviewCanvas } from '../../../preview/CoastalComponents'
import { useReviewTheme } from '../../../preview/ReviewTheme'
import { HeaderAction, Panel } from '../../../../../src/components/Board/CoastalPrimitives'
import { LightThemeIcon, SunsetThemeIcon } from '../../../../../src/components/Board/CoastalThemeIcons'

export default { title: 'Components/Actions/Icon button', component: HeaderAction, tags: ['autodocs'], parameters: { docs: { description: { component: "HeaderAction composes the shared secondary Action. Use compact for familiar header commands; provide the localized label even when visible text is hidden. Icon is a component, not an independent button; selected and disabled are native action states. Use text for ambiguous or primary actions. The header context owns responsive switching." } } } }
function IconReview() {
    const [theme, setTheme] = useReviewTheme()
    return <ReviewCanvas><Panel><h1>Icon button</h1><div className="sk-next-row">
    <HeaderAction icon={LightThemeIcon} label="Light" aria-pressed={theme === "light"} onClick={() => setTheme("light")}/>
    <HeaderAction icon={SunsetThemeIcon} label="Sunset" compact aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}/>
    <HeaderAction icon={SunsetThemeIcon} label="Disabled example" compact disabled/>
</div></Panel></ReviewCanvas>
}
export const Variants = { render: () => <IconReview/> }
