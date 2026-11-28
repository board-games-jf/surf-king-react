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

export function adaptiveMatchInfo(numPlayers) {
    return {
        format: MATCH_FORMATS.find(mode => mode.players.includes(numPlayers))?.id,
        hexes: numPlayers <= 3 ? 23 : numPlayers <= 5 ? 37 : 53,
        sharks: numPlayers <= 5 ? 2 : 4,
        lastStanding: numPlayers >= 6,
    }
}
