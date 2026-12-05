import sunburn from '../../assets/cards/r1/sunburn.webp'
import bigwave from '../../assets/cards/r1/bigwave.webp'
import tsunami from '../../assets/cards/r1/tsunami.webp'
import amulet from '../../assets/cards/r1/amulet.webp'
import stone from '../../assets/cards/r1/stone.webp'
import storm from '../../assets/cards/r1/storm.webp'
import cyclone from '../../assets/cards/r1/cyclone.webp'
import island from '../../assets/cards/r1/island.webp'
import energyx2 from '../../assets/cards/r1/energyx2.webp'
import lifeguardfloat from '../../assets/cards/r1/lifeguardfloat.webp'
import jumping from '../../assets/cards/r1/jumping.webp'
import surfcurrent from '../../assets/cards/r1/surfcurrent.webp'
import change from '../../assets/cards/r1/change.webp'
import hangloose from '../../assets/cards/r1/hangloose.webp'
import shark from '../../assets/cards/r1/shark.webp'

// Presentation-only art and functional colors; gameplay remains in SurfKingR1.
export const cardArt = {
    'Sunburn': sunburn,
    'Big wave': bigwave,
    'Tsunami': tsunami,
    'Amulet': amulet,
    'Stone': stone,
    'Storm': storm,
    'Cyclone': cyclone,
    'Island': island,
    'Energy x2': energyx2,
    Coconut: require('../../assets/cards/coconut.png'), // Temporary until the reviewed square asset is imported.
    'Lifeguard float': lifeguardfloat,
    'Jumping': jumping,
    'Surf Current': surfcurrent,
    'Change': change,
    'Hang loose': hangloose,
}

export const cardTone = {
    'Sunburn': 'attack',
    'Big wave': 'attack',
    'Tsunami': 'attack',
    'Amulet': 'protection',
    'Stone': 'obstacle',
    'Storm': 'obstacle',
    'Cyclone': 'obstacle',
    'Island': 'obstacle',
    'Energy x2': 'recovery',
    Coconut: 'recovery',
    'Lifeguard float': 'recovery',
    'Jumping': 'jump',
    'Surf Current': 'move',
    'Change': 'jump',
    'Hang loose': 'protection',
}

export const terrainArt = { Shark: shark, Stone: cardArt.Stone, Storm: cardArt.Storm, Cyclone: cardArt.Cyclone, Island: cardArt.Island }

// Classic-only faces retain the original assets. No R1 effect text is baked into
// the shared frame; each edition supplies its own rules and feedback.
const classicOnlyArt = {
    'Bottled water': require('../../assets/cards/bottledwater.png'),
    'Coconut': require('../../assets/cards/coconut.png'),
    'Energy': require('../../assets/cards/energy.png'),
    'Energy x3': require('../../assets/cards/energyx3.png'),
    'Swimming fin': require('../../assets/cards/swimmingfin.png'),
}
// Visual action cards are deliberately not part of the R1 deck art inventory.
export const freeActionCard = 'Recovery'
const freeActionArt = require('../../assets/cards/r1/recovery.webp')
const classicOnlyTone = {
    'Bottled water': 'move', Coconut: 'recovery', Energy: 'recovery',
    'Energy x3': 'recovery', 'Swimming fin': 'recovery',
}
export const resolveCardTone = name => name === freeActionCard ? 'recovery' : cardTone[name] || classicOnlyTone[name]
export const resolveCardArt = name => name === freeActionCard ? freeActionArt : cardArt[name] || classicOnlyArt[name]
