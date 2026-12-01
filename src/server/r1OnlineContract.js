import {
    r1MoveTargets, r1CardPlayable, r1CardTargets, r1CardPlayerTargets,
    r1DropPlayerTargets, r1MaxAttackDice, r1ConquestPhase, r1PlayerCard,
} from '../game/r1/SurfKingR1'

// Enumerate intents from existing edition queries. The engine is the final
// authority; no candidate preview consumes authoritative RNG.
export function legalR1Intents(G, ctx, seat) {
    if (G.winner != null || ctx.gameover || String(ctx.currentPlayer) !== String(seat)) return []
    const intent = (type, args = []) => ({ type, args })
    if (G.draft) return G.draft.available.map(id => intent('chooseStart', [id]))
    const player = G.players[seat]
    const phase = G.currentMove
    const legal = []
    const moves = r1MoveTargets(G, ctx)
    const quick = phase === 'use_card' ? r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx) : moves
    moves.forEach(id => legal.push(intent('maneuver', [id])))
    quick.forEach(id => legal.push(intent('quickManeuver', [id])))
    if (r1ConquestPhase(phase) || phase === 'use_card' || (phase === 'maneuver' && !moves.length)) legal.push(intent('pass'))
    if (phase === 'recover' && player.energy === 0) legal.push(intent('recover'))
    if (phase === 'swap_choice' && G.pendingSwap) {
        legal.push(intent('resolveSwap', [true]), intent('resolveSwap', [false]))
    }
    player.cards.forEach((card, index) => {
        if (!r1CardPlayable(G, ctx, index)) return
        const targets = r1CardTargets(G, ctx, index)
        if (r1PlayerCard(card.Name)) {
            const ids = r1CardPlayerTargets(G, ctx, index)
            ids.forEach(id => {
                const cell = G.players[id].cellPosition
                legal.push(intent('useCard', [index, cell, id]))
                if (ids.filter(other => G.players[other].cellPosition === cell).length === 1) legal.push(intent('useCard', [index, cell]))
            })
        } else if (targets.length) targets.forEach(id => legal.push(intent('useCard', [index, id])))
        else legal.push(intent('useCard', [index]))
    })
    const opponents = r1DropPlayerTargets(G, ctx)
    opponents.forEach(id => {
        const cell = G.players[id].cellPosition
        for (let dice = 1; dice <= r1MaxAttackDice(player.energy); dice++) {
            legal.push(intent('dropIn', [cell, dice, id]))
            if (opponents.filter(other => G.players[other].cellPosition === cell).length === 1) legal.push(intent('dropIn', [cell, dice]))
        }
    })
    return legal
}

// Every wire field is selected explicitly. No object spread of an engine
// player, cell, G, ctx, action log or event. Public card faces omit identity;
// only the viewer's hand contains its actual card IDs and faces.
const pick = (value, fields) => value == null ? null : Object.fromEntries(
    fields.filter(key => Object.prototype.hasOwnProperty.call(value, key)).map(key => [key, value[key]])
)
const publicCard = card => pick(card, ['Name', 'Category'])
const ownCard = card => pick(card, ['Name', 'Category', 'id'])
const route = event => pick(event, ['id', 'playerId', 'from', 'via', 'to'])
const combat = event => event ? {
    ...pick(event, ['id', 'attackerId', 'defenderId', 'attackerLoss', 'defenderLoss']),
    attackerDice: event.attackerDice.slice(), defenderDice: event.defenderDice.slice(),
} : null

export function projectR1Gameplay(state, seat) {
    const { G, ctx } = state
    const projected = {
        ...pick(G, ['ruleset', 'boardSize', 'format', 'winnerReason', 'turn', 'currentMove',
            'completedInRound', 'moved', 'redirected', 'winner', 'message', 'dropResultSequence']),
        order: G.order.slice(), finishers: G.finishers.slice(),
        ...(G.activeCellIds ? { activeCellIds: G.activeCellIds.slice() } : {}),
        cells: G.cells.map(cell => ({ position: cell.position, obstacle: publicCard(cell.obstacle) })),
        players: Object.fromEntries(Object.entries(G.players).map(([id, player]) => [id, {
            ...pick(player, ['position', 'cellPosition', 'energy', 'fellOffTheBoard']),
            handCount: player.cards.length, activeCard: player.activeCard.map(publicCard),
            ...(String(id) === String(seat) ? { hand: player.cards.map(ownCard) } : {}),
        }])),
        deckCount: G.deck.length, discardedCards: G.discardedCards.map(publicCard),
        pendingSwap: pick(G.pendingSwap, ['targetPlayerId', 'resumeMove']),
        atkDices: G.atkDices.slice(), defDices: G.defDices.slice(),
        dropResult: pick(G.dropResult, ['id', 'attackerId', 'defenderId', 'attackerLoss', 'defenderLoss']),
        cardVisualEvent: pick(G.cardVisualEvent, ['id', 'name', 'playerId', 'origin', 'to', 'targetId',
            'targetOrigin', 'amount', 'round', 'turnSlot', 'discarded']),
        combatVisualEvent: combat(G.combatVisualEvent),
        terrainEnergyEvent: pick(G.terrainEnergyEvent, ['id', 'playerId', 'amount', 'source', 'direction']),
        cycloneTravelEvent: route(G.cycloneTravelEvent),
        cycloneTravelEvents: (G.cycloneTravelEvents || []).map(route),
    }
    return { G: projected, ctx: {
        ...pick(ctx, ['currentPlayer', 'turn', 'numPlayers', 'phase']),
        ...(ctx.gameover ? { gameover: { winner: G.winner } } : {}),
    } }
}
