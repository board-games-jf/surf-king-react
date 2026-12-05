import React from 'react'
import LocalHistoryGame from '../../../src/pages/LocalPage/LocalHistoryGame'
import { SOLO_EXAMPLE } from '../../../src/game/bots/controllers'
import { games } from '../fixtures/gameFixtures'

export default function PlayableMatch({ edition, numPlayers, view, bots }) {
    const controllers = bots ? Array.from({ length: numPlayers }, (_, id) =>
        id === 0 ? 'human' : SOLO_EXAMPLE[1 + ((id - 1) % 3)]) : undefined
    return <LocalHistoryGame key={[edition, numPlayers, view, bots].join(':')}
        gameDefinition={games[edition]} numPlayers={numPlayers}
        initialViewMode={view} controllers={controllers}/>
}

