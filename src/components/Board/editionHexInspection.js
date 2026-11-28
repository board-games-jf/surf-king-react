import { classicMovementCost } from '../../game/SurfKingGame'
import { classicTargetHighlight, editionWinner, editionEnergyCap } from '../../game/editionPresentation'
import { hexNumber } from '../../map/layout/hexNumber'
import { getR1HexActions, getR1HexDropBlocks } from './r1HexActions'
import { getR1HexFeedback } from './r1HexFeedback'

const classicTerrain = {
    Shark: 'Entering costs 2 additional energy.',
    Storm: 'Entering costs 1 additional energy.',
    Stone: 'Blocks movement. Jumping can remove it.',
    Island: 'Entering restores up to 2 energy after movement cost.',
    Cyclone: 'Redirects the surfer. Further terrain effects may apply.',
}

// Edition-specific facts, shared presentation shape. No R1 estimates or dice
// rules are used for Classic. Do not simulate a random redirect to preview it.
export function getClassicHexInspection(G, ctx, id, selection = null) {
    const number = hexNumber(id, G.activeCellIds)
    const cell = G.cells[id], actor = G.players[ctx.currentPlayer]
    if (number == null || !cell || !actor) return null
    const winner = editionWinner(G)
    const energyCap = editionEnergyCap(G)
    const name = cell.obstacle?.Name
    const occupants = Object.values(G.players).filter(p => p.cellPosition === id)
    const target = G.players[cell.player?.position]
    const highlight = classicTargetHighlight(G, ctx, selection)
    const currentCard = selection ? actor.cards[selection.cardPos] : null
    const legal = highlight.cellIds.includes(id) && (!selection || currentCard?.Name === selection.card.Name)
    const options = []
    const blocks = []
    const cost = !selection && winner == null ? classicMovementCost(G, ctx, actor.cellPosition, id) : null
    const damage = name === 'Shark' ? 2 : name === 'Storm' ? 1 : 0
    const risk = cost != null && name !== 'Cyclone' && name !== 'Island' && cost + damage >= actor.energy ? 'Entering will cause a fall.' : null
    if (legal && selection) {
        options.push({ key: 'card', kind: 'card', label: selection.card.Name === 'Jumping' ? 'Remove obstacle' :
            highlight.kind === 'placement' ? 'Place ' + selection.card.Name : 'Use ' + selection.card.Name,
            detail: 'Use the selected card on this hex', confirmLabel: 'Confirm card' })
    } else if (legal && cost != null) {
        options.push({ key: 'move', kind: 'move', label: 'Move',
            cost: cost ? '−1 energy' : 'Free',
            detail: risk || (name === 'Cyclone' ? 'Redirect · landing effect unknown' :
                damage ? 'Plus −' + damage + ' terrain energy' : name === 'Island' ? 'Island restores up to 2 energy' :
                target ? 'Swap with fallen surfer' : 'End turn after movement'),
            risky: !!risk || !!damage || name === 'Cyclone' })
    } else if (legal && highlight.kind === 'attack' && target) {
        options.push({ key: 'drop-' + target.position, kind: 'drop', playerId: target.position,
            label: 'Drop In · Player ' + (target.position + 1),
            detail: actor.energy + ' attack dice vs ' + target.energy + ' defense dice · ties favor defender',
            confirmLabel: 'Confirm Drop In' })
    }
    if (!legal && !selection && G.currentMove === 'drop_in' && target && target.position !== actor.position && winner == null) {
        const reason = target.activeCard.some(c => c.Name === 'Amulet') ? 'Protected by Amulet' :
            target.activeCard.some(c => c.Name === 'Hang loose') ? 'Hang Loose blocks Drop In' :
            target.energy === 0 ? 'Fallen' : 'Drop In unavailable'
        blocks.push({ playerId: target.position, reason })
    }
    const title = name || (id >= 49 ? 'Beach' : id < 7 ? 'Starting hex' : 'Open water')
    const action = winner != null ? 'Match finished.' : options.length ? 'Choose and confirm an action.' :
        selection ? 'Choose a highlighted target for ' + selection.card.Name + '.' :
        name === 'Stone' ? 'Stone blocks movement.' : actor.cellPosition === id ? 'You are here.' :
        blocks[0]?.reason || 'No available action in this phase.'
    return { options, blocks, info: {
        id, number, title, entry: classicTerrain[name] || (id >= 49 ? 'Reach the beach to win.' : 'No terrain penalty.'),
        capacity: 1, energyCap, edition: 'classic', action, status: options.length ? 'ready' : 'blocked',
        risk, full: occupants.length >= 1, occupant: occupants[0] ? { position: occupants[0].position, energy: occupants[0].energy } : null,
        occupants: occupants.map(p => ({
            position: p.position, energy: p.energy,
            states: [winner === p.position ? 'Winner' : id >= 49 ? 'Finished' : p.energy === 0 ? 'Fallen' : null,
                p.activeCard.some(c => c.Name === 'Amulet') ? 'Amulet · Protected' : null,
                p.activeCard.some(c => c.Name === 'Hang loose') ? 'Hang Loose · Drop In shield' : null].filter(Boolean),
            eligible: options.some(o => o.kind === 'drop' && o.playerId === p.position),
            blocked: blocks.find(b => b.playerId === p.position)?.reason || null,
        }))
    } }
}

export function getEditionHexInspection(G, ctx, id, selection = null, highlight = null) {
    if (id == null) return null
    if (G.ruleset !== 'R1') return getClassicHexInspection(G, ctx, id, selection)
    const info = getR1HexFeedback(G, ctx, id, null, highlight)
    return info ? { info, options: getR1HexActions(G, ctx, id), blocks: getR1HexDropBlocks(G, ctx, id) } : null
}

// Re-query the current state at confirmation, so an obsolete UI option cannot
// dispatch an action after a phase, player, card selection or match change.
export function getClassicHexCommand(G, ctx, id, selection, key) {
    const option = getClassicHexInspection(G, ctx, id, selection)?.options.find(o => o.key === key)
    if (!option) return null
    if (option.kind === 'card') return { move: 'useCard', args: [selection.cardPos, [id]] }
    if (option.kind === 'drop') return { move: 'dropIn', args: [id] }
    return { move: 'maneuver', args: [G.players[ctx.currentPlayer].cellPosition, id] }
}
