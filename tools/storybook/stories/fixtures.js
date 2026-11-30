import { Client } from 'boardgame.io/client'
import { SurfKingGame } from '../../../src/game/SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft } from '../../../src/game/r1/SurfKingR1'

// Stable game definitions and seeds; never replace rule handlers or write
// fixture state into the active application or its persisted matches.
const editions = {
    classic: SurfKingGame,
    fixed: SurfKingR1,
    dynamic: SurfKingR1Adaptive,
    draft: SurfKingR1StrategicDraft,
}

export const games = Object.fromEntries(Object.entries(editions).map(([id, game]) => [
    id, { ...game, seed: 'surf-king-storybook-' + id },
]))

export function initialState(edition, numPlayers) {
    // Client initializes the real local state synchronously, just as
    // LocalHistoryGame does. No transport is started for isolated stories.
    return Client({ game: games[edition], numPlayers, debug: false }).store.getState()
}
