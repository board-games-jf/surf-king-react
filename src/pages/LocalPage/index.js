import React, { useState } from 'react'
import { resolveGameDefinition } from '../../game/editionPresentation'
import LocalHistoryGame from './LocalHistoryGame'
import MatchSetup from './MatchSetup'

export default function LocalPage() {
    const [session, setSession] = useState(null)
    if (!session) return <MatchSetup onPlay={match => setSession({ match, round: 0, viewMode: '3d' })} />
    const { match, round, viewMode } = session
    return <LocalHistoryGame key={round} numPlayers={match.numPlayers} gameDefinition={resolveGameDefinition(match)}
        controllers={match.controllers} initialViewMode={viewMode}
        onPlayAgain={mode => setSession(current => current && ({ ...current, round: current.round + 1, viewMode: mode }))}
        onLeave={() => setSession(null)} />
}
