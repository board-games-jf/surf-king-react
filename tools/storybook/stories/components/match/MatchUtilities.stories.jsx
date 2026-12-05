import React from 'react'
import { useReviewMode } from '../../../preview/ReviewTheme'
import HudPreview from '../../../preview/HudPreview'
import CoastalGameSurface from '../../../preview/CoastalGameSurface'

function Review(args) {
    const { edition } = useReviewMode()
    return <CoastalGameSurface><HudPreview isolated edition={edition} roster section="utilities" {...args}/></CoastalGameSurface>
}
export default { title: 'Components/Match/Utilities', id:'current-match-utilities', component:Review, args:{numPlayers:4}, argTypes:{numPlayers:{control:'select',options:[2,3,4,5,6,7]}} }
export const Default = { name:'Interactive controls' }
