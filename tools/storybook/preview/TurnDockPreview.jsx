import React, { useMemo, useState } from 'react'
import R1Controls from '../../../src/components/Board/R1Controls'
import ClassicControls from '../../../src/components/Board/ClassicControls'
import { createDeck } from '../../../src/game/SurfKingGame'
import { editionEnergyCap } from '../../../src/game/editionPresentation'
import { createR1Deck } from '../../../src/game/r1/SurfKingR1'
import { initialState } from '../fixtures/gameFixtures'
import './isolatedSurfboard.css'

const noop = () => {}
const previewMoves = { quickManeuver: noop, pass: noop, recover: noop, useCard: noop, resolveSwap: noop }
const cardNames = ['Amulet', 'Energy x2', 'Island', 'Stone', 'Lifeguard float']

// Visual fixture only: use real card definitions and the actual production HUD.
// Board commands are deliberately inert; use Gameplay/Match for playable states.
export default function TurnDockPreview({ edition, energy, cardCount, waiting, postMovement, conquest = false, conquestOutcome, recovery = false, initialHandOpen, initialInspectionIndex, movePhase, commandState, matchMessage, tabletopResults = false, isolated = false, handNames = cardNames }) {
    const { G, ctx, viewer } = useMemo(() => {
        const { G: initial, ctx } = initialState(edition, 4)
        const viewer = waiting ? (Number(ctx.currentPlayer) + 1) % 4 : Number(ctx.currentPlayer)
        const deck = edition === 'classic' ? createDeck(() => 0.5) : createR1Deck(edition === 'dynamic')
        const cards = handNames.slice(0, cardCount).map(name => deck.find(card => card.Name === name))
        const defender = (Number(ctx.currentPlayer) + 1) % 4
        return {
            ctx, viewer,
            G: { ...initial, players: { ...initial.players, [viewer]: { ...initial.players[viewer], energy: Math.min(energy, editionEnergyCap(initial)), cards },
                ...(conquest ? { [defender]: { ...initial.players[defender], energy: 0 } } : {}) },
                ...(recovery ? { currentMove: 'recover' } : {}),
                ...(movePhase ? { currentMove: movePhase, turn: 2 } : {}),
                ...(matchMessage ? { message: matchMessage } : {}),
                ...(conquest ? { turn: 2,
                    currentMove: conquestOutcome === 'swapped' ? 'swap_card' : conquestOutcome === 'kept' ? 'use_card' : 'swap_choice',
                    moved: conquestOutcome === 'swapped',
                    pendingSwap: conquestOutcome ? null : { targetPlayerId: defender, resumeMove: 'use_card' },
                    atkDices: conquestOutcome ? [4,1] : [6], defDices: conquestOutcome ? [1] : [3],
                    dropResult: { id: 1, attackerId: Number(ctx.currentPlayer), defenderId: defender,
                        attackerLoss: 0, defenderLoss: 1, ...(conquestOutcome ? { conquestOutcome } : {}) } } : {}),
                ...(postMovement ? { turn: 2, currentMove: 'swap_attack', moved: true,
                    atkDices: [4], defDices: [2], dropResult: { id: 1, attackerId: Number(ctx.currentPlayer),
                        defenderId: (Number(ctx.currentPlayer) + 1) % 4, attackerLoss: 0, defenderLoss: 1 } } : {}) },
        }
    }, [edition, energy, cardCount, waiting, postMovement, conquest, conquestOutcome, recovery, movePhase, matchMessage, handNames])
    const [selection, setSelection] = useState(() => commandState === 'attack' ? { kind: 'drop', diceCount: 1 } : null)
    return <div className={'r1-local-history-game' + (isolated ? ' sk-isolated-surfboard-preview' : '')}>
        <div className={'surf-match ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}>
            {edition === 'classic'
                ? <ClassicControls showMatchChrome={!isolated} G={G} ctx={ctx} viewerPlayerId={viewer} initialHandOpen={initialHandOpen} initialInspectionIndex={initialInspectionIndex} moves={previewMoves}
                    selection={selection} onCancel={() => setSelection(null)} onCard={noop} onPass={noop}/>
                : <R1Controls tabletopResults={tabletopResults} showMatchChrome={!isolated} G={G} ctx={ctx} viewerPlayerId={viewer} initialDiceOpen={commandState === 'ready' || commandState === 'attack' ? false : undefined} initialHandOpen={commandState ? false : initialHandOpen} initialInspectionIndex={initialInspectionIndex} moves={previewMoves}
                    selection={selection} setSelection={setSelection} onTarget={noop}/>}

        </div>
    </div>
}

