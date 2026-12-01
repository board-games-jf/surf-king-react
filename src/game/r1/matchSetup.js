// Shared setup contract for the local menu and engine. Slots are initiative order, not player IDs.
export function adaptiveStartingResources(numPlayers, slot, startingPositions = 'random') {
    const bonusEnergy = (numPlayers === 3 ? slot === 2 : slot >= Math.ceil(numPlayers / 2))
        && !(startingPositions === 'draft' && [3, 7].includes(numPlayers))
    const bonusCard = numPlayers === 3 ? slot >= 1 : numPlayers === 4 ? false :
        numPlayers >= 6 ? slot >= 4 : slot === numPlayers - 1
    return { energy: 2 + Number(bonusEnergy), cards: 2 + Number(bonusCard) }
}

export const MATCH_FORMATS = [
    { id: 'Duel', players: [2], description: 'A direct showdown. Race to the beach against one rival.' },
    { id: 'Competition', players: [3, 4, 5], description: 'A tactical race with more rivals, cards and contested routes.' },
    { id: 'Dominion', players: [6, 7], description: 'A crowded ocean. Reach the beach first or become the last surfer standing.' },
]

// The legacy sizes remain valid topology keys for existing snapshots.
export const ADAPTIVE_BOARD_LAYOUTS = [
    { size: 22, legacySize: 23, cut: 2 },
    { size: 34, legacySize: 37, cut: 4 },
    { size: 50, legacySize: 53, cut: 6 },
]

export function adaptiveMatchInfo(numPlayers) {
    return {
        format: MATCH_FORMATS.find(mode => mode.players.includes(numPlayers))?.id,
        hexes: ADAPTIVE_BOARD_LAYOUTS[numPlayers <= 3 ? 0 : numPlayers <= 5 ? 1 : 2].size,
        sharks: numPlayers <= 5 ? 2 : 4,
        lastStanding: numPlayers >= 6,
    }
}
