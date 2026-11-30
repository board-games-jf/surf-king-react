import { captureCombat, resolvedCombat } from './combatPresentation'
import { captureClassicCard, resolvedClassicCard } from './cardPresentation'
import { INVALID_MOVE, TurnOrder } from 'boardgame.io/core'
import _ from 'lodash'
import {
    MOVE_BACKWARD,
    MOVE_BACKWARD_LEFT,
    MOVE_BACKWARD_RIGHT,
    MOVE_FORWARD,
    MOVE_FORWARD_LEFT,
    MOVE_FORWARD_RIGHT,
} from './Board'
import {
    CardAmulet,
    CardBigWave,
    CardBottledWater,
    CardCategoryObstacle,
    CardChange,
    CardCoconut,
    CardCyclone,
    CardEnergy,
    CardEnergyX2,
    CardEnergyX3,
    CardHangLoose,
    CardIsland,
    CardJumping,
    CardLifeGuardFloat,
    CardShark,
    CardStone,
    CardStorm,
    CardSunburn,
    CardSwimmingFin,
    CardTsunami,
} from './Cards'

export const MAX_ENERGY = 4
export const MAX_CARDS_ON_HAND = 5
export const GRID_SIZE = 53

export const MOVE_USE_CARD = 'use_card'
export const MOVE_DROP_IN = 'drop_in'
export const MOVE_MANEUVER = 'maneuver'

/********************************************************************************/
// Auxiliary functions
/********************************************************************************/
export const applyEnergyToLose = (G, ctx, player, energyToLose) => {
    player.energy = Math.min(Math.max(player.energy - energyToLose, 0), MAX_ENERGY)
    if (player.energy === 0) {
        player.fellOffTheBoard = getTurn(G, ctx)
    }
}

// Presentation metadata only: use the resolved path and clamped energy, never roll again.
function recordClassicTerrain(G, player, from, trace, energyBefore, baseCost) {
    if (!trace.length) return
    const baseline = Math.min(MAX_ENERGY, Math.max(0, energyBefore - baseCost))
    for (const step of trace) {
        const id = (G.classicTerrainSequence || 0) + 1
        G.classicTerrainSequence = id
        const event = { ...step, id, playerId: player.position }
        if (step.source !== CardCyclone.Name) {
            event.direction = step.source === CardIsland.Name ? 'gain' : 'loss'
            event.amount = Math.abs(player.energy - baseline)
            event.fallen = energyBefore > 0 && player.energy === 0
            G.terrainEnergyEvent = {
                id,
                playerId: player.position,
                source: step.source,
                direction: event.direction,
                amount: event.amount,
            }
        }
        G.classicTerrainEvents = [...(G.classicTerrainEvents || []), event]
    }
    const first = trace.find((step) => step.source === CardCyclone.Name)
    if (first && from !== player.cellPosition && first.via !== player.cellPosition) {
        G.cycloneTravelEvent = {
            id: G.classicTerrainSequence,
            playerId: player.position,
            from,
            via: first.via,
            to: player.cellPosition,
        }
    }
}

const changePlayer = (G, ctx, targetCellPosition, card) => {
    const currentPlayer = G.players[ctx.currentPlayer]
    const currentPlayerCellPosition = currentPlayer.cellPosition
    const targetPlayer = G.players[G.cells[targetCellPosition]?.player?.position]

    if (!targetPlayer || (card && !canDamageTarget(G, targetCellPosition))) {
        return false
    }

    let energyToLose = 0
    const trace = [],
        energyBefore = currentPlayer.energy
    const { newTo, newEnergyToLose } = checkAndProcessAnyObstacle(G, ctx, targetCellPosition, energyToLose, trace)
    targetCellPosition = newTo
    energyToLose = newEnergyToLose

    applyEnergyToLose(G, ctx, currentPlayer, energyToLose)

    currentPlayer.cellPosition = targetCellPosition
    targetPlayer.cellPosition = currentPlayerCellPosition

    G.cells[currentPlayerCellPosition].player = targetPlayer
    G.cells[targetCellPosition].player = currentPlayer
    recordClassicTerrain(G, currentPlayer, currentPlayerCellPosition, trace, energyBefore, 0)

    return true
}

// Standalone helpers retain their optional RNG defaults; match actions use the restorable plugin.
const randomFor = (ctx) => (ctx?.random?.Number ? () => ctx.random.Number() : Math.random)

export const createDeck = (random = Math.random) => {
    const deck = []

    const addCards = (card, quantity) => {
        for (let i = 0; i < quantity; i++) {
            deck.push(card)
        }
    }

    // Obstacles
    addCards(CardCyclone, 4)
    addCards(CardIsland, 4)
    addCards(CardStone, 4)
    addCards(CardStorm, 4)
    // addCards(CardShark, 0); // NOTE: The board already have 4 Sharks

    // Actions
    addCards(CardBigWave, 4)
    addCards(CardBottledWater, 4)
    addCards(CardCoconut, 4)
    addCards(CardChange, 2)
    addCards(CardEnergy, 8)
    addCards(CardEnergyX2, 4)
    addCards(CardEnergyX3, 2)
    addCards(CardHangLoose, 1)
    addCards(CardJumping, 2)
    addCards(CardLifeGuardFloat, 4)
    addCards(CardSwimmingFin, 4)
    addCards(CardSunburn, 4)
    addCards(CardTsunami, 4)

    // Acessories
    addCards(CardAmulet, 1)

    shuffleArray(deck, random)
    shuffleArray(deck, random)

    return deck
}

export const checkAndProcessAnyObstacle = (G, ctx, to, energyToLose, trace = [], visited = new Set()) => {
    if (visited.has(to)) return { newTo: to, newEnergyToLose: energyToLose }
    visited.add(to)
    const source = G.cells[to].obstacle?.Name
    switch (source) {
        case CardCyclone.Name: {
            // TODO: Check when "To" is negative.
            const via = to
            to = nextCellUnoccupied(G, to, ctx.currentPlayer, randomFor(ctx))
            if (via !== to) trace.push({ source, via, to })
            if (!oneOfTheLastEndCell(to)) {
                return checkAndProcessAnyObstacle(G, ctx, to, energyToLose, trace, visited)
            }
            break
        }
        case CardIsland.Name:
            trace.push({ source, to })
            energyToLose -= 2
            break
        case CardStorm.Name:
            trace.push({ source, to })
            ++energyToLose
            break
        case CardShark.Name:
            trace.push({ source, to })
            energyToLose += 2
            break
        default:
            break
    }

    return { newTo: to, newEnergyToLose: energyToLose }
}

export const createCell = (position, obstacle, player) => ({ position, obstacle, player })

export const createPlayer = (position, cards) => ({
    position,
    cards,
    played: false,
    shouldReceiveCard: false,
    blocked: false,
    energy: MAX_ENERGY,
    cellPosition: -1,
    fellOffTheBoard: -1,
    activeCard: [],
    moved: false,
})

export const decreasePlayerEnergyByCard = (G, ctx, cellPosition, card) => {
    const targetPlayer = G.players[G.cells[cellPosition].player?.position]
    if (canDamageTarget(G, cellPosition) && [CardBigWave.Name, CardSunburn.Name].includes(card.Name)) {
        const energyToLose = card.Name === CardBigWave.Name ? 2 : 1
        applyEnergyToLose(G, ctx, targetPlayer, energyToLose)

        if (targetPlayer.energy === 0) {
            transferRandomCardFromPlayerToOtherOne(targetPlayer, G.players[ctx.currentPlayer], randomFor(ctx))
        }

        return true
    }

    return false
}

export const decreaseRemainingTurnForActiveCards = (G, ctx, playerPosition) => {
    const player = G.players[playerPosition]

    player.activeCard.forEach((card) => --card.RemaningTurn)
    player.activeCard.forEach((card) => {
        if (G.cells?.[card.CellPosition]?.obstacle) {
            if (card.RemaningTurn === 0) {
                G.cells[card.CellPosition].obstacle = undefined
            } else {
                G.cells[card.CellPosition].obstacle = {
                    ...G.cells[card.CellPosition].obstacle,
                    RemaningTurn: card.RemaningTurn,
                }
            }
        }
    })
    player.activeCard
        .filter((card) => card.RemaningTurn === 0)
        .forEach((card) => {
            const cardPos = player.cards.findIndex((c) => c.Name === card.Name && c.CellPosition === card.CellPosition)
            if (cardPos >= 0) {
                const card = player.cards[cardPos]
                if (card.Category !== CardCategoryObstacle) {
                    G.discardedCards.push(card)
                }
                player.cards.splice(cardPos, 1)
            }
        })

    player.activeCard = player.activeCard.filter((card) => card.RemaningTurn > 0)
}

export const discardCardsIfNeeded = (G, player, cardLimitOnHand, random = Math.random) => {
    if (player.cards.length >= MAX_CARDS_ON_HAND) {
        let i = player.cards.length - cardLimitOnHand
        while (i-- > 0) {
            const cardPos = Math.floor(random() * player.cards.length)
            const card = player.cards[cardPos]
            if (card.Category !== CardCategoryObstacle) {
                G.discardedCards.push(card)
            }
            player.cards.splice(cardPos, 1)
        }
    }
}

export const executeCardAction = (G, ctx, cardPos, args) => {
    const currentPlayer = G.players[ctx.currentPlayer]
    const card = currentPlayer.cards[cardPos]

    let hasBeenUsed = true
    let mustBeDiscarded = true
    switch (card.Name) {
        case CardStone.Name: {
            const cellPosition = args[0]
            const hasCardBeenUsedBefore = hasActiveStone(currentPlayer)
            if (hasCardBeenUsedBefore) {
                hasBeenUsed = false
            } else {
                const obstacle = { ...card, CellPosition: cellPosition, OwnerPosition: currentPlayer.position }
                hasBeenUsed = placeObstacle(G, ctx, cellPosition, obstacle)
                if (hasBeenUsed) {
                    card.CellPosition = cellPosition
                    currentPlayer.activeCard.push({ ...card, RemaningTurn: 3 })
                }
            }
            mustBeDiscarded = false
            break
        }
        case CardCyclone.Name:
        case CardIsland.Name:
        case CardStorm.Name:
        case CardShark.Name: {
            const cellPosition = args[0]
            const obstacle = { ...card, CellPosition: cellPosition, OwnerPosition: currentPlayer.position }
            hasBeenUsed = placeObstacle(G, ctx, cellPosition, obstacle)
            break
        }
        case CardBigWave.Name:
        case CardSunburn.Name:
            hasBeenUsed = decreasePlayerEnergyByCard(G, ctx, args[0], card)
            break
        case CardBottledWater.Name:
            currentPlayer.activeCard.push(card)
            break
        case CardCoconut.Name:
        case CardEnergy.Name:
        case CardEnergyX2.Name:
        case CardEnergyX3.Name:
            increasePlayerEnergy(G, ctx, card)
            break
        case CardLifeGuardFloat.Name:
        case CardSwimmingFin.Name:
            hasBeenUsed = canRecoverWithCard(G, ctx, currentPlayer)
            if (hasBeenUsed) {
                increasePlayerEnergy(G, ctx, card)
                currentPlayer.fellOffTheBoard = -1
            }
            break
        case CardChange.Name:
            hasBeenUsed = changePlayer(G, ctx, args[0], card)
            break
        case CardJumping.Name:
            hasBeenUsed = removeObstacle(G, ctx, args[0])
            break
        case CardTsunami.Name:
            hasBeenUsed = tsunami(G, ctx, args[0])
            break
        case CardAmulet.Name:
        case CardHangLoose.Name:
            currentPlayer.activeCard.push({ ...card, RemaningTurn: 1 })
            mustBeDiscarded = false
            break
        default:
            break
    }

    if (hasBeenUsed && mustBeDiscarded) {
        // Jumping can remove an earlier owned Stone from this same hand.
        const usedIndex = currentPlayer.cards.indexOf(card)
        if (usedIndex >= 0) {
            if (card.Category !== CardCategoryObstacle) G.discardedCards.push(card)
            currentPlayer.cards.splice(usedIndex, 1)
        }
    }

    return hasBeenUsed
}

export const getCard = (G, ctx) => {
    const currentPlayer = G.players[ctx.currentPlayer]
    if (currentPlayer.shouldReceiveCard) {
        currentPlayer.shouldReceiveCard = false
        discardCardsIfNeeded(G, currentPlayer, MAX_CARDS_ON_HAND - 1, randomFor(ctx))
        const card = getDeckCard(G, randomFor(ctx))
        currentPlayer.cards.push(card)
    } else {
        discardCardsIfNeeded(G, currentPlayer, MAX_CARDS_ON_HAND, randomFor(ctx))
    }
}

export const getDeckCard = (G, random = Math.random) => {
    if (G.deck.length === 0) {
        G.deck = G.discardedCards
            .map((value) => ({ value, sort: random() }))
            .sort((a, b) => a.sort - b.sort)
            .map(({ value }) => value)
    }

    // return G.deck.pop()
    const cardPos = Math.floor(random() * G.deck.length)
    const card = G.deck[cardPos]
    G.deck.splice(cardPos, 1)
    return card
}

const getTurn = (G, ctx) => G.turn

const gotoNextMove = (G, ctx) => {
    switch (G.currentMove) {
        case MOVE_USE_CARD:
            G.currentMove = MOVE_DROP_IN
            break
        case MOVE_DROP_IN:
            G.currentMove = MOVE_MANEUVER
            break
        case MOVE_MANEUVER:
            G.currentMove = MOVE_USE_CARD
            break
        default:
            break
    }
}

export const increasePlayerEnergy = (G, ctx, card) => {
    const currentPlayer = G.players[ctx.currentPlayer]

    const values = {
        [CardCoconut.Name]: () => (currentPlayer.energy = MAX_ENERGY),
        [CardEnergy.Name]: () => (currentPlayer.energy = Math.min(currentPlayer.energy + 1, MAX_ENERGY)),
        [CardEnergyX2.Name]: () => (currentPlayer.energy = Math.min(currentPlayer.energy + 2, MAX_ENERGY)),
        [CardEnergyX3.Name]: () => (currentPlayer.energy = Math.min(currentPlayer.energy + 3, MAX_ENERGY)),
        [CardLifeGuardFloat.Name]: () => (currentPlayer.energy = Math.min(currentPlayer.energy + 2, MAX_ENERGY)),
        [CardSwimmingFin.Name]: () => (currentPlayer.energy = Math.min(currentPlayer.energy + 1, MAX_ENERGY)),
    }
    values[card.Name]()
}

export const isCloseTo = (a, b) => {
    const forwardOrBackward = Math.abs(a - b) === MOVE_FORWARD
    const forwardOrBackward_Right = Math.abs(a - b) === MOVE_FORWARD_RIGHT
    const forwardOrBackward_Left = Math.abs(a - b) === MOVE_FORWARD_LEFT
    return forwardOrBackward || forwardOrBackward_Right || forwardOrBackward_Left
}

// TODO: Shall we consider player.energy === 0?
const isFallOfTheBoard = (turn, player) => player.fellOffTheBoard > -1 && player.fellOffTheBoard <= turn

const isPlayerUsingHangLoose = (player) => player.activeCard.find((card) => card.Name === CardHangLoose.Name)

const isPlayerWearingAmulet = (player) => player.activeCard.find((card) => card.Name === CardAmulet.Name)

const movePlayer = (G, ctx, player, from, to, energyToLose, trace = []) => {
    const baseCost = energyToLose,
        energyBefore = player.energy
    const { newTo, newEnergyToLose } = checkAndProcessAnyObstacle(G, ctx, to, energyToLose, trace)
    to = newTo
    energyToLose = newEnergyToLose

    if (to !== from) {
        G.cells[to].player = G.cells[from].player
        G.cells[from].player = undefined
    }

    player.cellPosition = to

    applyEnergyToLose(G, ctx, player, energyToLose)
    recordClassicTerrain(G, player, from, trace, energyBefore, baseCost)
}

export const moveToNextHexUnoccupiedByTsunami = (G, ctx, playerPos, from, to, trace = [], visited = new Set()) => {
    if (!G.cells[to] || visited.has(to)) return false
    visited.add(to)
    const targetPlayer = G.players[playerPos]
    if (isPlayerWearingAmulet(targetPlayer)) {
        return false
    }

    const hasAnotherPlayer = G.cells[to].player && G.cells[to].player.position !== playerPos
    if (hasAnotherPlayer) {
        return moveToNextHexUnoccupiedByTsunami(G, ctx, playerPos, from, to + MOVE_BACKWARD, trace, visited)
    }

    if (G.cells[to].obstacle?.Name === CardStone.Name) {
        return moveToNextHexUnoccupiedByTsunami(G, ctx, playerPos, from, to + MOVE_BACKWARD, trace, visited)
    }

    if (G.cells[to].obstacle?.Name === CardCyclone.Name) {
        // TODO: Check when "To" is negative.
        const via = to
        to = nextCellUnoccupied(G, to, playerPos, randomFor(ctx))
        trace.push({ source: CardCyclone.Name, via, to })
        return moveToNextHexUnoccupiedByTsunami(G, ctx, playerPos, from, to, trace, visited)
    }

    movePlayer(G, ctx, targetPlayer, from, to, 0, trace)

    return true
}

const nextCellUnoccupied = (G, cellPosition, playerIndex, random) => {
    let nextUnoccupiedPosition = cellPosition
    const dice = rollDice(random)
    const newPos = [
        MOVE_FORWARD,
        MOVE_FORWARD_RIGHT,
        MOVE_BACKWARD_LEFT,
        MOVE_BACKWARD,
        MOVE_BACKWARD_RIGHT,
        MOVE_FORWARD_LEFT,
    ]
    let occupied = true
    while (occupied) {
        // TODO: Check when "To" is negative.
        // while (to - newPos[dice] < 0) {
        //     dice = Math.floor(Math.random() * 6);
        // }
        if (oneOfTheLastEndCell(nextUnoccupiedPosition)) {
            break
        }
        nextUnoccupiedPosition += newPos[dice]
        // A blocked ray cannot redirect outside the board. Keep the current cell.
        if (!G.cells[nextUnoccupiedPosition]) return cellPosition
        const hasAnotherPlayer =
            G.cells[nextUnoccupiedPosition].player &&
            G.cells[nextUnoccupiedPosition].player.position !== G.players[playerIndex].position
        const hasStone = G.cells[nextUnoccupiedPosition].obstacle?.Name === CardStone.Name
        occupied = hasAnotherPlayer || hasStone
    }

    return nextUnoccupiedPosition
}

const oneOfTheLastEndCell = (cellPosition) => GRID_SIZE - 4 <= cellPosition && cellPosition < GRID_SIZE

const canPlaceObstacle = (G, id) => !!G.cells[id] && !G.cells[id].player && !G.cells[id].obstacle
const canDamageTarget = (G, id) => {
    const target = G.players[G.cells[id]?.player?.position]
    return !!target && !isPlayerWearingAmulet(target)
}
const canRemoveObstacle = (G, id) => !!G.cells[id]?.obstacle
const canRecoverWithCard = (G, ctx, player) => player.energy === 0 && isFallOfTheBoard(getTurn(G, ctx), player)
const hasActiveStone = (player) => player.activeCard.some((ac) => ac.Name === CardStone.Name && ac.RemaningTurn > 0)
const isTsunamiColumn = (id) => Array.from({ length: 8 }, (_, i) => i * MOVE_FORWARD).includes(id)

// Pure presentation queries use the same checks as the original actions.
export function classicCardOptions(G, ctx, index) {
    const player = G.players[ctx.currentPlayer],
        card = player?.cards[index]
    const unavailable = { available: false, targeted: false, kind: 'move', cellIds: [] }
    if (!card || G.currentMove !== MOVE_USE_CARD || ctx.phase === 'phaseA') return unavailable
    let predicate,
        kind = 'move'
    switch (card.Name) {
        case CardStone.Name:
            if (hasActiveStone(player)) return { ...unavailable, targeted: true, kind: 'placement' }
        // falls through
        case CardCyclone.Name:
        case CardIsland.Name:
        case CardStorm.Name:
        case CardShark.Name:
            kind = 'placement'
            predicate = (id) => canPlaceObstacle(G, id)
            break
        case CardBigWave.Name:
        case CardSunburn.Name:
        case CardChange.Name:
            kind = 'attack'
            predicate = (id) => canDamageTarget(G, id)
            break
        case CardJumping.Name:
            kind = 'jump'
            predicate = (id) => canRemoveObstacle(G, id)
            break
        case CardTsunami.Name:
            // Retain the existing local board's selectable interior columns.
            kind = 'attack'
            predicate = (id) => isTsunamiColumn(id) && id > 0 && id < 49
            break
        case CardLifeGuardFloat.Name:
        case CardSwimmingFin.Name:
            return { ...unavailable, available: canRecoverWithCard(G, ctx, player) }
        default:
            return { ...unavailable, available: true }
    }
    const cellIds = G.cells.flatMap((_, id) => (predicate(id) ? [id] : []))
    return { available: cellIds.length > 0, targeted: true, kind, cellIds }
}

const placeObstacle = (G, ctx, cellPosition, obstacle) => {
    if (canPlaceObstacle(G, cellPosition)) {
        G.cells[cellPosition].obstacle = obstacle
        return true
    }
    return false
}

const removeObstacle = (G, ctx, cellPosition) => {
    const obstacle = G.cells[cellPosition]?.obstacle
    if (canRemoveObstacle(G, cellPosition)) {
        if (obstacle.OwnerPosition) {
            G.players[obstacle.OwnerPosition].activeCard = G.players[obstacle?.OwnerPosition]?.activeCard.filter(
                (card) =>
                    card.Name !== CardStone.Name ||
                    (card.Name === CardStone.Name && card.CellPosition !== obstacle.CellPosition)
            )

            G.players[obstacle.OwnerPosition].cards = G.players?.[obstacle?.OwnerPosition]?.cards.filter(
                (card) =>
                    card.Name !== CardStone.Name ||
                    (card.Name === CardStone.Name && card.CellPosition !== obstacle.CellPosition)
            )
        }

        G.cells[cellPosition].obstacle = undefined
        return true
    }

    return false
}

const resetPlayerPlayed = (G) => {
    Object.values(G.players).forEach((p) => (p.played = false))
}

const rollDice = (random) => Math.floor(random() * 6)

export const transferRandomCardFromPlayerToOtherOne = (fromPlayer, toPlayer, random = Math.random) => {
    const allowed = {}
    fromPlayer.cards.forEach((card, index) => {
        if (!fromPlayer.activeCard.find((c) => c.Name === card.Name && c.CellPosition === card.CellPosition)) {
            allowed[index] = card
        }
    })

    const keys = [...Object.keys(allowed)]
    if (keys.length > 0) {
        const cardPos = Math.floor(random() * keys.length)
        const card = { ...fromPlayer.cards[cardPos] }
        fromPlayer.cards.splice(cardPos, 1)
        if (!_.isEmpty(card)) {
            toPlayer.cards.push(card)
        }
    }
}

const shuffleArray = (array, random) => {
    for (let i = array.length - 1; i > 0; --i) {
        const j = Math.floor(random() * (i + 1))
        ;[array[i], array[j]] = [array[j], array[i]]
    }
}

const tsunami = (G, ctx, cellPosition) => {
    if (!isTsunamiColumn(cellPosition)) {
        return false
    }

    if (G.cells[cellPosition]?.player) {
        moveToNextHexUnoccupiedByTsunami(
            G,
            ctx,
            G.cells[cellPosition].player.position,
            cellPosition,
            cellPosition + MOVE_BACKWARD
        )
    }

    for (let i = 0; i < 3; ++i) {
        cellPosition += MOVE_FORWARD_RIGHT
        if (G.cells[cellPosition]?.player) {
            moveToNextHexUnoccupiedByTsunami(
                G,
                ctx,
                G.cells[cellPosition].player.position,
                cellPosition,
                cellPosition + MOVE_BACKWARD
            )
        }

        cellPosition += MOVE_BACKWARD_LEFT
        if (G.cells[cellPosition]?.player) {
            moveToNextHexUnoccupiedByTsunami(
                G,
                ctx,
                G.cells[cellPosition].player.position,
                cellPosition,
                cellPosition + MOVE_BACKWARD
            )
        }
    }

    return true
}

/********************************************************************************/
// Moves
/********************************************************************************/
export const useCard = (G, ctx, cardPos, args) => {
    if (G.currentMove !== MOVE_USE_CARD) {
        return INVALID_MOVE
    }

    const currentPlayer = G.players[ctx.currentPlayer]

    const publicCardBefore = captureClassicCard(G, ctx.currentPlayer, cardPos, args)
    const previousTerrain = G.classicTerrainEvents
    if (previousTerrain) G.classicTerrainEvents = []
    const hasBeenUsed = executeCardAction(G, ctx, cardPos, args)
    if (!hasBeenUsed) {
        if (previousTerrain) G.classicTerrainEvents = previousTerrain
        return INVALID_MOVE
    }

    G.cardVisualEvent = resolvedClassicCard(G, publicCardBefore)

    if (!currentPlayer.played && ctx.numMoves === 1) {
        pass(G, ctx)
    }
}

export const canClassicDropIn = (G, ctx, targetCellPosition) => {
    const current = G.players[ctx.currentPlayer]
    const target = G.players[G.cells[targetCellPosition]?.player?.position]
    return (
        G.currentMove === MOVE_DROP_IN &&
        !!current &&
        !!target &&
        !current.blocked &&
        current.energy !== 0 &&
        target.energy !== 0 &&
        !isPlayerWearingAmulet(target) &&
        !isPlayerUsingHangLoose(target) &&
        isCloseTo(current.cellPosition, targetCellPosition)
    )
}

export const dropIn = (G, ctx, targetCellPosition) => {
    if (!canClassicDropIn(G, ctx, targetCellPosition)) return INVALID_MOVE
    if (G.classicTerrainEvents) G.classicTerrainEvents = []
    const currentPlayer = G.players[ctx.currentPlayer]
    const targetPlayer = G.players[G.cells[targetCellPosition].player.position]
    const combatBefore = captureCombat(currentPlayer, targetPlayer)

    let atkLosses = 0
    let defLosses = 0
    G.atkDices = Array.from({ length: currentPlayer.energy }, () => rollDice(randomFor(ctx)))
        .sort()
        .reverse()
    G.defDices = Array.from({ length: targetPlayer.energy }, () => rollDice(randomFor(ctx)))
        .sort()
        .reverse()
    for (let i = 0; i < MAX_ENERGY; ++i) {
        if (i >= G.atkDices.length || i >= G.defDices.length) {
            break
        }

        if (G.atkDices[i] > G.defDices[i]) {
            // atk win
            ++defLosses
        } else {
            // def win
            ++atkLosses
        }
    }

    currentPlayer.energy = Math.max(currentPlayer.energy - atkLosses, 0)
    if (currentPlayer.energy === 0) {
        currentPlayer.fellOffTheBoard = getTurn(G, ctx)

        targetPlayer.cards.push(getDeckCard(G, randomFor(ctx)))
    }

    targetPlayer.energy = Math.max(targetPlayer.energy - defLosses, 0)
    const combatEvent = resolvedCombat(G, combatBefore)
    if (targetPlayer.energy === 0) {
        targetPlayer.fellOffTheBoard = getTurn(G, ctx)

        if (targetPlayer.cards.length > 0) {
            transferRandomCardFromPlayerToOtherOne(targetPlayer, currentPlayer, randomFor(ctx))
        }

        if (!changePlayer(G, ctx, targetPlayer.cellPosition, null)) {
            // TODO: Is it possible to get here?
            return INVALID_MOVE
        }
    }

    G.combatVisualEvent = combatEvent
}

export const canManeuver = (G, ctx, from, to) => {
    const player = G.players?.[ctx?.currentPlayer]
    const destination = G.cells[to]

    return (
        G.currentMove === MOVE_MANEUVER &&
        !!player &&
        !!destination &&
        !player.blocked &&
        player.energy > 0 &&
        !isFallOfTheBoard(getTurn(G, ctx), player) &&
        (!destination.player || isFallOfTheBoard(getTurn(G, ctx), G.players[destination.player.position])) &&
        destination.obstacle?.Name !== CardStone.Name &&
        isCloseTo(to, from)
    )
}

// Base movement cost only. Terrain is resolved separately, including random redirects.
export function classicMovementCost(G, ctx, from, to) {
    if (!canManeuver(G, ctx, from, to)) return null
    const player = G.players[ctx.currentPlayer]
    const occupant = G.cells[to].player
    if (occupant && isFallOfTheBoard(getTurn(G, ctx), G.players[occupant.position])) return 0
    return player.activeCard.some((card) => card.Name === CardBottledWater.Name) ? 0 : 1
}

export const maneuver = (G, ctx, from, to) => {
    const baseCost = classicMovementCost(G, ctx, from, to)
    if (baseCost == null) return INVALID_MOVE

    const currentPlayer = G.players[ctx.currentPlayer]
    if (G.classicTerrainEvents) G.classicTerrainEvents = []
    const hasCardBottledWater = currentPlayer.activeCard.find((card) => card.Name === CardBottledWater.Name)

    if (G.cells[to].player && isFallOfTheBoard(getTurn(G, ctx), G.players[G.cells[to].player.position])) {
        if (!changePlayer(G, ctx, to, null)) {
            // TODO: Is it possible to get here?
            return INVALID_MOVE
        }
    } else {
        movePlayer(G, ctx, currentPlayer, from, to, baseCost)
    }

    if (hasCardBottledWater) {
        currentPlayer.activeCard = currentPlayer.activeCard.filter((card) => {
            return card.Name !== CardBottledWater.Name
        })
    }

    currentPlayer.moved = true

    pass(G, ctx)
}

export const pass = (G, ctx) => {
    const currentPlayer = G.players[ctx.currentPlayer]

    switch (G.currentMove) {
        case MOVE_USE_CARD:
            if (isFallOfTheBoard(getTurn(G, ctx), currentPlayer)) {
                currentPlayer.energy = Math.min(currentPlayer.energy + 1, MAX_ENERGY)
                currentPlayer.fellOffTheBoard = -1
                currentPlayer.blocked = true
            } else {
                currentPlayer.blocked = false
            }

            gotoNextMove(G, ctx)

            break
        case MOVE_DROP_IN:
            gotoNextMove(G, ctx)

            break
        case MOVE_MANEUVER:
            discardCardsIfNeeded(G, currentPlayer, MAX_CARDS_ON_HAND, randomFor(ctx))

            if (ctx.phase === 'phaseA') {
                currentPlayer.played = true

                const nextPlayerPosition = (currentPlayer.position + 1) % ctx.numPlayers

                // NOTE: This is the way to erase moved and shouldReceiveCard flag.
                G.players[nextPlayerPosition].moved = false
                G.players[nextPlayerPosition].shouldReceiveCard = false

                return
            }

            if (!isFallOfTheBoard(getTurn(G, ctx), currentPlayer) && !currentPlayer.blocked && !currentPlayer.moved) {
                currentPlayer.energy = Math.min(currentPlayer.energy + 1, MAX_ENERGY)
            }

            discardCardsIfNeeded(G, currentPlayer, MAX_CARDS_ON_HAND, randomFor(ctx))

            gotoNextMove(G, ctx)

            currentPlayer.played = true
            if (everyonePlay(G)) {
                resetPlayerPlayed(G)
                ++G.turn
            }

            const nextPlayerPosition = (currentPlayer.position + 1) % ctx.numPlayers

            // NOTE: This is the way to decrease the remaining turn of active cards for the next player before he plays a card.
            decreaseRemainingTurnForActiveCards(G, ctx, nextPlayerPosition)

            // NOTE: This is the way to erase moved and shouldReceiveCard flag.
            G.players[nextPlayerPosition].moved = false
            G.players[nextPlayerPosition].shouldReceiveCard = false

            ctx.events.endTurn()
            break
        default:
            break
    }
}

/********************************************************************************/
// Setup
/********************************************************************************/
const endIf = (G) => {
    for (let i = GRID_SIZE - 4; i < GRID_SIZE; ++i) {
        const player = G.players[G.cells?.[i]?.player?.position]
        if (player) {
            return { winner: player }
        }
    }
}

const everyonePlay = (G) => {
    return Object.values(G.players).every((p) => p.played === true)
}

const onEndPhaseA = (G, ctx) => {
    gotoNextMove(G, ctx)
    resetPlayerPlayed(G)
    ++G.turn
}

export const setup = (ctx) => {
    const cells = new Array(GRID_SIZE)

    // TODO: Create the deck base on game mode
    const random = randomFor(ctx)
    const deck = createDeck(random)

    const getRandomDeckCard = () => {
        const cardPos = Math.floor(random() * deck.length)
        const card = deck[cardPos]
        deck.splice(cardPos, 1)
        return card
    }

    const players = {}
    for (let i = 0; i < ctx.numPlayers; ++i) {
        const initialCards = [getRandomDeckCard(), getRandomDeckCard()]
        players[i] = createPlayer(i, initialCards)
    }

    let order = Object.keys(players)
    // order = order.sort(() => Math.random() - 0.5) // TODO: Other mode?

    // TODO: set player positions according to number of players.
    for (let i = 0; i < ctx.numPlayers; ++i) {
        players[order[i]].cellPosition = i
        cells[i] = createCell(i, undefined, players[order[i]])
    }

    cells[28] = { position: 28, obstacle: CardShark, player: undefined }
    cells[29] = { position: 29, obstacle: CardShark, player: undefined }
    cells[30] = { position: 30, obstacle: CardShark, player: undefined }
    cells[31] = { position: 31, obstacle: CardShark, player: undefined }
    for (let i = 0; i < GRID_SIZE; ++i) {
        if (!cells[i]) {
            cells[i] = createCell(i, undefined, undefined)
        }
    }

    const events = []

    return { cells, players, events, turn: 0, order, deck, discardedCards: [], currentMove: MOVE_MANEUVER }
}

/********************************************************************************/
// Board
/********************************************************************************/

export const SurfKingGame = {
    name: 'SurfKing',

    setup: setup,

    turn: {
        order: TurnOrder.CUSTOM_FROM('order'),
        onBegin: (G, ctx) => {
            if (ctx.phase !== 'phaseB') return
            const player = G.players[ctx.currentPlayer]
            if (!G.deck.length && !G.discardedCards.length) return
            player.shouldReceiveCard = true
            getCard(G, ctx)
        },
    },

    phases: {
        phaseA: {
            moves: { maneuver },
            turn: { minMoves: 1, maxMoves: 1 },
            onBegin: (G, ctx) => {
                ++G.turn
            },
            onEnd: onEndPhaseA,
            endIf: everyonePlay,
            next: 'phaseB',
            start: true,
        },
        phaseB: {
            moves: { useCard, dropIn, maneuver, pass },
            onBegin: (G, ctx) => {
                resetPlayerPlayed(G)
            },
        },
    },

    minPlayers: 2,
    maxPlayers: 7,

    disableUndo: true,

    endIf: endIf,
}
