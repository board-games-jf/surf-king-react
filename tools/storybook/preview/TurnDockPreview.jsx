import React, { useMemo, useState } from 'react'
import R1Controls from '../../../src/components/Board/R1Controls'
import { createR1Deck } from '../../../src/game/r1/SurfKingR1'
import { initialState } from '../fixtures/gameFixtures'

const noop = () => {}
const previewMoves = { quickManeuver: noop, pass: noop, recover: noop, useCard: noop, resolveSwap: noop }
const cardNames = ['Amulet', 'Energy x2', 'Island', 'Stone', 'Lifeguard float']

// Visual fixture only: use real card definitions and the actual production HUD.
// Board commands are deliberately inert; use Gameplay/Match for playable states.
export default function TurnDockPreview({ edition, energy, cardCount, waiting, postMovement }) {
    const { G, ctx, viewer } = useMemo(() => {
        const { G: initial, ctx } = initialState(edition, 4)
        const viewer = waiting ? (Number(ctx.currentPlayer) + 1) % 4 : Number(ctx.currentPlayer)
        const deck = createR1Deck(edition === 'dynamic')
        const cards = cardNames.slice(0, cardCount).map(name => deck.find(card => card.Name === name))
        return {
            ctx, viewer,
            G: { ...initial, players: { ...initial.players, [viewer]: { ...initial.players[viewer], energy, cards } },
                ...(postMovement ? { turn: 2, currentMove: 'swap_attack', moved: true,
                    atkDices: [4], defDices: [2], dropResult: { id: 1, attackerId: Number(ctx.currentPlayer),
                        defenderId: (Number(ctx.currentPlayer) + 1) % 4, attackerLoss: 0, defenderLoss: 1 } } : {}) },
        }
    }, [edition, energy, cardCount, waiting, postMovement])
    const [selection, setSelection] = useState(null)
    return <div className="r1-local-history-game">
        <div className="surf-match surf-match-r1">
            <R1Controls G={G} ctx={ctx} viewerPlayerId={viewer} moves={previewMoves}
                selection={selection} setSelection={setSelection} onTarget={noop}/>
        </div>
    </div>
}

