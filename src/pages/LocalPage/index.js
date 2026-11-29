import React, { useState } from 'react'
import { resolveGameDefinition } from '../../game/editionPresentation'
import LocalHistoryGame from './LocalHistoryGame'
import MatchSetup from './MatchSetup'

export default function LocalPage() {
    const [match, setMatch] = useState(null)
    if (!match) return <MatchSetup onPlay={setMatch} />
    return <LocalHistoryGame numPlayers={match.numPlayers} gameDefinition={resolveGameDefinition(match)} controllers={match.controllers} />
}
