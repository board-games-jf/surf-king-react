import React, { useMemo } from 'react'
import DraftBoard from '../../../../src/pages/LocalPage/DraftBoard'
import { BotHudContext } from '../../../../src/components/Board/BotHud'
import CoastalGameSurface from '../../preview/CoastalGameSurface'
import { initialState } from '../../fixtures/gameFixtures'

function DraftReview({ bot = false, numPlayers = 4 }) {
    const { G } = useMemo(() => initialState('draft', numPlayers), [numPlayers])
    const chooser = G.draft.remainingPlayers[0]
    const controllers = Array.from({ length: numPlayers }, (_, id) => bot && id === chooser ? 'hard' : 'human')
    const hud = bot ? { activePlayerId: chooser, status: 'Paused', paused: true, fast: false, togglePaused: () => {}, toggleFast: () => {} } : null
    return <CoastalGameSurface><BotHudContext.Provider value={hud}>
        <DraftBoard G={G} moves={{}} controllers={controllers} readOnly preview={!bot}/>
    </BotHudContext.Provider></CoastalGameSurface>
}

export default { title: 'Gameplay/Strategic draft', component: DraftReview,
    args: { numPlayers: 4 }, argTypes: { numPlayers: { control: 'select', options: [2,3,4,5,6,7] } },
    parameters: { layout: 'fullscreen', docs: { description: { component: 'The real shared DraftBoard with seeded draft state, historical read-only and paused bot review. Live draft choices and renderer transition are exercised in Gameplay / Match with global Game mode set to Strategic Draft. No live session or storage is changed by these isolated states.' } } } }
export const Historical = { name: 'Historical inspection' }
export const BotPaused = { name: 'Bot paused', args: { bot: true, numPlayers: 7 } }
