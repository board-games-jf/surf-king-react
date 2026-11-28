import React, { useMemo, useState } from 'react'
import { Client } from 'boardgame.io/react'
import { SurfKingGame } from '../../game/SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft } from '../../game/r1/SurfKingR1'
import Board from '../../components/Board/Board'
import LocalHistoryGame from './LocalHistoryGame'
import MatchSetup from './MatchSetup'

function OriginalMatch({ numPlayers }) {
    const SKClient = useMemo(() => Client({ game: SurfKingGame, numPlayers, board: Board, debug: false }), [numPlayers])
    return <SKClient />
}

export default function LocalPage() {
    const [match, setMatch] = useState(null)
    if (!match) return <MatchSetup onPlay={setMatch} />
    const { numPlayers, ruleset, positions, controllers } = match
    if (ruleset === 'legacy') return <OriginalMatch numPlayers={numPlayers} />
    const gameDefinition = ruleset === 'R1' ? SurfKingR1 : positions === 'draft' ? SurfKingR1StrategicDraft : SurfKingR1Adaptive
    return <LocalHistoryGame numPlayers={numPlayers} gameDefinition={gameDefinition} controllers={controllers} />
}
