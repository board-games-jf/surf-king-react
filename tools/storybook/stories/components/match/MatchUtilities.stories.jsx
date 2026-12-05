import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import HudPreview from '../../../preview/HudPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'

function Review(args) {
    const { edition } = useReviewMode()
    return <CoastalGameSurface><HudPreview isolated edition={edition} roster section="utilities" {...args}/></CoastalGameSurface>
}
export default { tags: ['autodocs'], title: 'Components/Match/Utilities', id:'current-match-utilities', component:Review, parameters: { docs: { description: { component: "Use the real MatchHud utilities section for match-level preferences and the shared rules disclosure, not player turn commands. The review adapter supplies theme, renderer and locale preferences and inert match context; use Gameplay/Match to test actual renderer switching and game interactions. Accessible labels, keyboard focus and modal dismissal remain owned by the shared utilities. The scenario player count is a fixture input, not a component API. Verify both themes, languages and constrained viewports." } } }, args:{numPlayers:4}, argTypes:{numPlayers:{control:'select',options:[2,3,4,5,6,7]}} }
export const Default = { name:'Interactive controls' }
