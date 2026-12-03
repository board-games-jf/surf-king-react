import React, { useMemo, useState } from 'react'
import R1Controls from '../../../../src/components/Board/R1Controls'
import { createR1Deck } from '../../../../src/game/r1/SurfKingR1'
import { initialState } from '../../fixtures/gameFixtures'

const noop = () => {}
const previewMoves = { quickManeuver: noop, pass: noop, recover: noop, useCard: noop, resolveSwap: noop }
const cardNames = ['Amulet', 'Energy x2', 'Island', 'Stone', 'Lifeguard float']

// Visual fixture only: use real card definitions and the actual production HUD.
// Board commands are deliberately inert; use Gameplay/Match for playable states.
function TurnDockPreview({ edition, energy, cardCount, waiting, postMovement }) {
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

export default {
    title: 'Legacy/Gameplay/Turn Dock', id: 'components-turn-dock',
    component: R1Controls,
    render: args => <TurnDockPreview key={[args.edition, args.energy, args.cardCount, args.waiting, args.postMovement].join(':')} {...args}/>,
    args: { edition: 'dynamic', energy: 3, cardCount: 2, waiting: false, postMovement: false },
    argTypes: {
        edition: { control: 'inline-radio', options: ['dynamic', 'fixed'] },
        energy: { control: { type: 'range', min: 1, max: 5, step: 1 } },
        cardCount: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        waiting: { control: 'boolean' },
        postMovement: { control: 'boolean' },
    },
    parameters: { docs: { description: { component:
        'Full production R1 HUD and personal dock, isolated for visual review. Round one shows Cards, disabled Drop In and movement guidance together. Hand disclosure and card inspection use real UI interactions; board commands are inert and resource overrides are visual fixtures, not legal match snapshots. Use Gameplay/Match for rule execution, Classic, Strategic Draft and real map rendering.' } } },
}

export const RoundOne = { name: 'Round one' }
export const FixedRoundOne = { name: 'Fixed round one', args: { edition: 'fixed' } }
export const EmptyHand = { name: 'Empty hand', args: { cardCount: 0 } }
export const FullHand = { name: 'Full hand', args: { cardCount: 5, energy: 5 } }
export const Waiting = { name: 'Waiting viewer', args: { waiting: true } }

export const PostMovement = { name: 'Post movement / Dynamic', args: { postMovement: true, energy: 4 } }
export const FixedPostMovement = { name: 'Post movement / Fixed', args: { edition: 'fixed', postMovement: true, energy: 4 } }
