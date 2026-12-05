import intl from 'react-intl-universal'
import { MAX_ENERGY } from '../../game/r1/SurfKingR1'

// Shared edition-aware effect descriptions; no legality or command logic.
const descriptions = {
    'Energy x2': 'Gain 2 energy (max 5).',
    'Lifeguard float': 'Recover with 3 energy.',
    'Big wave': 'Opponent within 2 hexes loses up to 2 energy (minimum 1 remaining).',
    Sunburn: 'Opponent within 3 hexes loses 1 energy (minimum 1 remaining).',
    Stone: 'Place within 3 hexes; the surfer who first enters normally loses 1 energy and Stone is removed.',
    Tsunami: 'Opponent within 1 hex loses up to 3 energy (minimum 1 remaining).',
    Storm: 'Place within 2 hexes; entry costs 1 energy.',
    Cyclone: 'Place within 2 hexes; entry redirects to a random free neighboring hex. Triggers further Cyclones, without revisiting one.',
    Island: 'Place within 2 hexes; every ordinary entry restores 2 energy, up to {cap}; Island stays in place.',
    Jumping: 'Land on an adjacent hazard, stay there and ignore its effect.',
    Amulet: 'Protect against opponent attacks and Change until your next turn.',
    Change: 'Swap positions with an unprotected standing opponent within 2 hexes. Unlike a Drop In conquest, this card ends your turn.',
    'Hang loose': 'Block Drop In until your next turn; attack cards and Change still apply.',
    'Surf Current': 'Move two legal steps. Once played, only movement is allowed until both steps are complete. Stop early only on reaching the beach or falling; draw only once if upright.',
}

const adaptiveDescriptions = {
    Coconut: 'Gain 1 energy before terrain on every movement this turn (max 5), including Cyclone redirects and conquests.',
    'Big wave': 'Opponent within 3 hexes loses up to 2 energy (minimum 1 remaining).',
    Sunburn: 'Opponent within 4 hexes loses 1 energy (minimum 1 remaining).',
    Cyclone: 'Place within 3 hexes; entry redirects to a random free neighboring hex. Triggers further Cyclones, without revisiting one.',
    'Hang loose': 'Gain 1 energy (max 5) and block Drop In until your next turn; attack cards and Change still apply.',
}
const movementCardNote = 'Uses all normal movement. Unavailable after a conquest swap.'
const movementCardNames = ['Jumping', 'Surf Current', 'Change']
export const describeR1Card = (G, name) => {
    const dynamic = Boolean(G?.boardSize && adaptiveDescriptions[name])
    const fallback = dynamic ? adaptiveDescriptions[name] : descriptions[name]
    if (!fallback) return undefined
    const key = 'ui.card.effect.' + (dynamic ? 'dynamic' : 'r1') + '.' + name.toLowerCase().replace(/ /g,'_')
    const values = name === 'Island' ? {cap:MAX_ENERGY} : undefined
    const description = intl.get(key,values).d(values ? fallback.replace('{cap}',String(values.cap)) : fallback)
    return movementCardNames.includes(name) ? description + ' ' + intl.get('ui.card.effect.movementNote').d(movementCardNote) : description
}
