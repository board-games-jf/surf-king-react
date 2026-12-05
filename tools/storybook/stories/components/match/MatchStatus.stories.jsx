import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import HudPreview from '../../../preview/HudPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'

function Review(args) {
    const { edition } = useReviewMode()
    return <CoastalGameSurface><HudPreview isolated edition={edition} roster section="status" {...args}/></CoastalGameSurface>
}
export default { tags: ['autodocs'], title: 'Components/Match/Status', id:'current-match-status', component:Review, parameters: { docs: { description: { component: "The real MatchHud status section and RoundStatus report public round progress and current player order. Use the authoritative public match state; do not infer turns from viewer identity. The scenario control changes player count (2–7), not engine rules. Player roster, utilities and surfboard commands have separate review entries. The global mode selects the applicable rules; validate light/dark, compact layouts and readable status." } } }, args:{numPlayers:4}, argTypes:{numPlayers:{control:'select',options:[2,3,4,5,6,7]}} }
export const Default = { name:'Round and players' }
