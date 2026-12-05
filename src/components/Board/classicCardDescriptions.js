import intl from 'react-intl-universal'
import { MAX_ENERGY } from '../../game/SurfKingGame'

// Static summaries of the existing Classic card dispatch in SurfKingGame.js.
// These descriptions do not determine availability or modify a move.
const descriptions = {
    Stone: 'Place a Stone that blocks normal movement into its hex.',
    Cyclone: 'Place a hazard that redirects surfers to a free hex.',
    Island: 'Place an Island; entry restores 2 energy before applying any other movement costs; final energy is capped at {cap}.',
    Storm: 'Place a Storm; entry costs 1 additional energy.',
    Shark: 'Place a Shark; entry costs 2 additional energy.',
    'Big wave': 'An eligible opponent loses 2 energy.',
    Sunburn: 'An eligible opponent loses 1 energy.',
    'Bottled water': 'Your next normal movement has no base energy cost.',
    Coconut: 'Restore energy to the maximum (4).',
    Energy: 'Gain 1 energy, up to 4.',
    'Energy x2': 'Gain 2 energy, up to 4.',
    'Energy x3': 'Gain 3 energy, up to 4.',
    'Lifeguard float': 'Recover from a fall with 2 energy when eligible.',
    'Swimming fin': 'Recover from a fall with 1 energy when eligible.',
    Change: 'Exchange positions with an eligible opponent.',
    Jumping: 'Remove an eligible obstacle.',
    Tsunami: 'Push affected surfers backwards along the selected wave column.',
    Amulet: 'Protect against opponent attacks while active.',
    'Hang loose': 'Prevent Drop In attacks while active.',
}

export const describeClassicCard = name => descriptions[name]
    ? intl.get('ui.card.effect.classic.' + name.toLowerCase().replace(/ /g,'_'), name === 'Island' ? {cap:MAX_ENERGY} : undefined).d(descriptions[name].replace('{cap}',String(MAX_ENERGY)))
    : undefined
