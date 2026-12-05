import React from 'react'
import PlayableMatch from '../../preview/PlayableMatch'
import { useReviewMode } from '../../preview/ReviewTheme'
import CoastalGameSurface from '../../preview/CoastalGameSurface'

// Theme is presentation-only: switching it never remounts the live local match.
function CoastalMatch(args) {
    const { mode, view } = useReviewMode()
    return <CoastalGameSurface>
        <PlayableMatch {...args} edition={mode} view={view}/>
    </CoastalGameSurface>
}

export default {
    title: 'Gameplay/Match', id: 'current-gameplay-match',
    component: CoastalMatch,
    args: { numPlayers: 4, bots: false },
    argTypes: {
        numPlayers: { control: 'select', options: [2, 3, 4, 5, 6, 7] },
        bots: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Current playable coastal HUD: the real local session, map, color-coded round progress, player roster, personal medallion, original-card-back inventory, shared energy and action controls. The same HUD components are reviewed in Components and Patterns. Use global Game mode, Board view and Theme; Controls configure player count and bots. Changing game mode or renderer creates a new seeded preview; theme changes preserve state. The draft is the existing 2D setup; the renderer applies after setup. Legacy remains available for comparison. Detailed feedback, inspection, localization and results are follow-up design work; this does not connect to a live online room.' } } },
}

export const Playable = { name: 'Playable match' }
export const SevenPlayers = { name: 'Seven players / compact roster', args: { numPlayers: 7 }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }
export const SoloWithBots = { name: 'Solo with bots', args: { bots: true } }
