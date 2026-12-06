import { INVALID_MOVE } from 'boardgame.io/core'
import { setupAdaptiveR1, setupR1, r1Neighbors, r1MoveTargets, r1CardTargets,
    r1CardPlayerTargets, r1AttackRange, r1PlacementRange, r1DropIn, r1Maneuver,
    r1QuickManeuver, useR1Card, passR1, SurfKingR1Adaptive, r1Inventory, beginR1Turn } from './SurfKingR1'

function fixture(n, adaptive = true) {
    const ctx = { numPlayers: n, currentPlayer: '0',
        random: { Number: () => 0, Shuffle: values => values.slice(), D6: () => 6 },
        events: { endTurn: jest.fn() } }
    return { G: (adaptive ? setupAdaptiveR1 : setupR1)(ctx), ctx }
}
function grant(G, name) {
    const index = G.deck.findIndex(c => c.Name === name)
    if (index >= 0) G.players[0].cards.push(...G.deck.splice(index, 1))
    else {
        const owner = Object.values(G.players).find(p => p.cards.some(c => c.Name === name))
        if (!owner) throw new Error(`Missing fixture card: ${name}`)
        const heldIndex = owner.cards.findIndex(c => c.Name === name)
        if (owner === G.players[0]) return heldIndex
        G.players[0].cards.push(...owner.cards.splice(heldIndex, 1))
    }
    return G.players[0].cards.length - 1
}
test.each([2, 3, 4, 5, 6, 7])('adaptive setup for %i players', n => {
    const { G } = fixture(n)
    expect(G.cells).toHaveLength(53)
    expect(G.activeCellIds).toHaveLength(n <= 3 ? 22 : n <= 5 ? 34 : 50)
    expect(G.boardSize).toBe(G.activeCellIds.length)
    expect(G.activeCellIds.filter(id => id >= 46 && id <= 48)).toEqual([])
    const starts = Object.values(G.players).map(p => p.cellPosition)
    expect(new Set(starts).size).toBe(n)
    expect(starts.every(id => G.activeCellIds.includes(id))).toBe(true)
    expect(G.activeCellIds.filter(id => id >= 49)).toEqual(n <= 5 ? [50, 51] : [49, 50, 51, 52])
    for (const id of G.activeCellIds) expect(r1Neighbors(id, G).every(to => G.activeCellIds.includes(to))).toBe(true)
    expect(G.cells.filter(c => c.obstacle?.Name === 'Shark').map(c => c.position))
        .toEqual(n <= 3 ? [22, 23] : n <= 5 ? [29, 30] : n === 6 ? [29, 30, 35, 38] : [29, 31, 35, 37])
    G.order.forEach((id, slot) => {
        expect(G.players[id].energy).toBe(2 + (n === 3 ? (slot === 2 ? 1 : 0) : (slot >= Math.ceil(n / 2) ? 1 : 0)))
        expect(G.players[id].cards).toHaveLength(2 + ((n === 3 ? slot >= 1 : n === 4 ? false : n >= 6 ? slot >= 4 : slot === n - 1) ? 1 : 0))
    })
    const deck = [...G.deck, ...Object.values(G.players).flatMap(p => p.cards)]
    expect(G.dynamicDeckVersion).toBe(3)
    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(c => c.id)).size).toBe(52)
    expect(r1Inventory(G).map(([card, count]) => deck.filter(c => c.Name === card.Name).length === count)).not.toContain(false)
    expect(r1Inventory(G).map(([, count]) => count)).toEqual([6,6,5,5,2,3,4,3,3,2,2,3,3,3,2])
})
test('inactive targets and atomic invalid quick movement', () => {
    const { G, ctx } = fixture(2)
    G.players[0].cellPosition = 8
    expect(r1QuickManeuver(G, ctx, 11)).toBe(INVALID_MOVE)
    expect(G.currentMove).toBe('use_card')
    const i = grant(G, 'Cyclone')
    const targets = r1CardTargets(G, ctx, i)
    expect(targets.includes(29)).toBe(true)
    expect(targets.every(id => G.activeCellIds.includes(id))).toBe(true)
    expect(useR1Card(G, ctx, i, 11)).toBe(INVALID_MOVE)
    G.currentMove = 'maneuver'
    expect(r1MoveTargets(G, ctx).includes(11)).toBe(false)
})
test('Tsunami rejects two edges, retains damage and energy floor; reference unchanged', () => {
    const { G, ctx } = fixture(2)
    G.turn = 2
    G.players[0].cellPosition = 8
    G.players[1].cellPosition = 22
    G.players[1].energy = 3
    const i = grant(G, 'Tsunami')
    expect(r1AttackRange(G, 'Tsunami')).toBe(1)
    expect(r1CardPlayerTargets(G, ctx, i)).toEqual([])
    expect(useR1Card(G, ctx, i, 22, 1)).toBe(INVALID_MOVE)
    const adjacent = r1Neighbors(8, G)[0]
    G.players[1].cellPosition = adjacent
    G.players[1].energy = 4
    expect(r1CardPlayerTargets(G, ctx, i)).toEqual([1])
    useR1Card(G, ctx, i, adjacent, 1)
    expect(G.players[1].energy).toBe(1)
    const old = fixture(2, false).G
    expect(r1AttackRange(old, 'Tsunami')).toBe(1)
    expect(r1PlacementRange(old, 'Cyclone')).toBe(2)
    expect(old.activeCellIds).toBeUndefined()
})
test('last standing wins before optional conquest', () => {
    const { G, ctx } = fixture(6)
    G.turn = 2
    G.players[0].cellPosition = 22
    G.players[0].energy = 3
    G.players[1].cellPosition = 23
    G.players[1].energy = 1
    for (let i = 2; i < 6; i++) G.players[i].energy = 0
    const dice = [6, 6, 1]
    ctx.random.D6 = () => dice.shift()
    r1DropIn(G, ctx, 23, 2, 1)
    expect(G.winner).toBe(0)
    expect(G.winnerReason).toBe('dominion')
    expect(G.pendingSwap).toBeNull()
    expect(SurfKingR1Adaptive.endIf(G)).toEqual({ winner: 0 })
    expect(passR1(G, ctx)).toBe(INVALID_MOVE)
})
test('terrain fall awards Dominion to other standing surfer', () => {
    const { G, ctx } = fixture(6)
    G.turn = 2
    G.currentMove = 'maneuver'
    G.players[0].cellPosition = 22
    G.players[0].energy = 2
    for (let i = 2; i < 6; i++) G.players[i].energy = 0
    r1Maneuver(G, ctx, 29)
    expect(G.players[0].energy).toBe(0)
    expect(G.winner).toBe(1)
    expect(G.winnerReason).toBe('dominion')
    expect(ctx.events.endTurn).not.toHaveBeenCalled()
})
test('no Dominion when all fall or in smaller formats', () => {
    for (const n of [5, 6]) {
        const { G, ctx } = fixture(n)
        G.turn = 2
        G.currentMove = 'maneuver'
        G.players[0].cellPosition = 22
        G.players[0].energy = 2
        for (let i = n === 5 ? 2 : 1; i < n; i++) G.players[i].energy = 0
        r1Maneuver(G, ctx, 29)
        expect(G.players[0].energy).toBe(0)
        expect(G.winner).toBeNull()
        expect(ctx.events.endTurn).toHaveBeenCalledTimes(1)
    }
})
test('first active beach wins immediately', () => {
    for (const n of [2, 6]) {
        const { G, ctx } = fixture(n)
        G.currentMove = 'maneuver'
        G.players[0].cellPosition = 43
        r1Maneuver(G, ctx, 50)
        expect(G.winner).toBe(0)
        expect(G.winnerReason).toBe('beach')
        expect(ctx.events.endTurn).not.toHaveBeenCalled()
    }
})

test('adaptive Hang Loose gains one energy and reference only protects', () => {
    for (const adaptive of [false, true]) {
        const { G, ctx } = fixture(2, adaptive)
        const p = G.players[0]
        p.energy = 2
        const i = grant(G, 'Hang loose')
        useR1Card(G, ctx, i)
        expect(p.energy).toBe(adaptive ? 3 : 2)
        expect(p.activeCard[0].Name).toBe('Hang loose')
        expect(r1AttackRange(G, 'Sunburn')).toBe(adaptive ? 4 : 3)
        expect(r1AttackRange(G, 'Big wave')).toBe(adaptive ? 3 : 2)
    }
})
test('adaptive Surf Current rejects voluntary stop after first step', () => {
    const { G, ctx } = fixture(2)
    const existing = G.players[0].cards.findIndex(card => card.Name === 'Surf Current')
    const i = existing >= 0 ? existing : grant(G, 'Surf Current')
    expect(G.players[0].cards[i].Name).toBe('Surf Current')
    useR1Card(G, ctx, i)
    r1Maneuver(G, ctx, 8)
    expect(G.currentMove).toBe('current_second')
    expect(passR1(G, ctx)).toBe(INVALID_MOVE)
    r1Maneuver(G, ctx, 15)
    expect(ctx.events.endTurn).toHaveBeenCalledTimes(1)
})


test.each([false, true])('Lifeguard still recovers to three energy (adaptive: %s)', adaptive => {
    const { G, ctx } = fixture(2, adaptive)
    G.currentMove = 'recover'
    G.players[0].energy = 0
    const i = grant(G, 'Lifeguard float')
    expect(useR1Card(G, ctx, i)).toBeUndefined()
    expect(G.players[0].energy).toBe(3)
    expect(G.cardVisualEvent.amount).toBe(3)
    expect(G.currentMove).toBe('maneuver')
})

test.each([2, 3, 4, 5, 6, 7])('narrow finish graph is connected and each beach has one access (%i)', n => {
    const { G, ctx } = fixture(n)
    const beaches = G.activeCellIds.filter(id => id >= 49)
    beaches.forEach(id => expect(r1Neighbors(id, G)).toEqual([id - 7]))
    const distance = new Map(beaches.map(id => [id, 0]))
    const queue = beaches.slice()
    for (let i = 0; i < queue.length; i++) {
        for (const to of r1Neighbors(queue[i], G)) if (!distance.has(to)) {
            distance.set(to, distance.get(queue[i]) + 1)
            queue.push(to)
        }
    }
    expect(queue.slice().sort((a, b) => a - b)).toEqual(G.activeCellIds)
    Object.values(G.players).forEach(p => expect(distance.get(p.cellPosition)).toBe(7))
    G.players[0].cellPosition = 43
    G.turn = 2
    const index = grant(G, 'Cyclone')
    for (const removed of [46, 47, 48]) {
        expect(r1Neighbors(removed, G)).toEqual([])
        expect(r1CardTargets(G, ctx, index)).not.toContain(removed)
        expect(useR1Card(G, ctx, index, removed)).toBe(INVALID_MOVE)
        expect(r1QuickManeuver(G, ctx, removed)).toBe(INVALID_MOVE)
    }
})

test.each([2, 4, 6])('Cyclone redirect to a narrow beach wins immediately (%i)', n => {
    const { G, ctx } = fixture(n)
    G.turn = 2
    G.currentMove = 'maneuver'
    G.players[0].cellPosition = 36
    G.players[0].energy = 3
    G.cells[43].obstacle = G.deck.splice(G.deck.findIndex(c => c.Name === 'Cyclone'), 1)[0]
    ctx.random.Number = () => .9999
    expect(r1Maneuver(G, ctx, 43)).toBeUndefined()
    expect(G.players[0].cellPosition).toBe(50)
    expect(G.winner).toBe(0)
    expect(G.winnerReason).toBe('beach')
    expect(ctx.events.endTurn).not.toHaveBeenCalled()
})

test.each([[23, [43, 47]], [37, [43, 46, 47]], [53, [43, 46, 47]]])(
    'legacy Dynamic snapshots retain original beach neighbors (%i)', (boardSize, neighbors) => {
        const { G, ctx } = fixture(2)
        // The serialized boardSize is the topology discriminator.
        G.boardSize = boardSize
        G.activeCellIds = Array.from({ length: 53 }, (_, id) => id).filter(id =>
            r1Neighbors(id, G).length > 0)
        expect(G.activeCellIds).toHaveLength(boardSize)
        expect(r1Neighbors(50, G)).toEqual(neighbors)
        G.currentMove = 'maneuver'
        G.players[0].cellPosition = 47
        expect(r1Maneuver(G, ctx, 50)).toBeUndefined()
        expect(G.winner).toBe(0)
    }
)

test('Fixed Board retains the original full finish topology', () => {
    const { G } = fixture(2, false)
    expect(G.boardSize).toBeUndefined()
    expect(r1Neighbors(50, G)).toEqual([43, 46, 47])
})


function grantCoconut(G) {
    const p = G.players[0]
    const existing = p.cards.findIndex(c => c.Name === 'Coconut')
    if (existing >= 0) return existing
    const index = G.deck.findIndex(c => c.Name === 'Coconut')
    if (index >= 0) return grant(G, 'Coconut')
    const owner = Object.values(G.players).find(q => q.cards.some(c => c.Name === 'Coconut'))
    p.cards.push(...owner.cards.splice(owner.cards.findIndex(c => c.Name === 'Coconut'), 1))
    return p.cards.length - 1
}

test('Coconut is active only during the current Dynamic turn and gains energy before terrain', () => {
    const { G, ctx } = fixture(2)
    const p = G.players[0]
    p.cellPosition = 8
    p.energy = 1
    const to = r1Neighbors(8, G).find(id => !G.cells[id].obstacle && id !== G.players[1].cellPosition)
    G.cells[to].obstacle = G.deck.splice(G.deck.findIndex(c => c.Name === 'Storm'), 1)[0]
    const i = grantCoconut(G)
    useR1Card(G, ctx, i)
    expect(p.energy).toBe(1)
    expect(p.activeCard.some(c => c.Name === 'Coconut')).toBe(true)
    r1Maneuver(G, ctx, to)
    expect(p.energy).toBe(1)
    expect(p.activeCard.some(c => c.Name === 'Coconut')).toBe(false)
    expect(G.discardedCards.some(c => c.Name === 'Coconut')).toBe(true)
})

test('Coconut counts a Cyclone redirect separately and caps energy', () => {
    for (const energy of [1, 4, 5]) {
        const { G, ctx } = fixture(2)
        const p = G.players[0]
        p.cellPosition = 8
        p.energy = energy
        const to = r1Neighbors(8, G).find(id => !G.cells[id].obstacle && id !== G.players[1].cellPosition && r1Neighbors(id, G).some(exit => exit !== 8 && !G.cells[exit].obstacle && exit !== G.players[1].cellPosition))
        G.cells[to].obstacle = G.deck.splice(G.deck.findIndex(c => c.Name === 'Cyclone'), 1)[0]
        const exits = r1Neighbors(to, G).filter(id => id !== 8 && Object.values(G.players).filter(q => q.cellPosition === id).length < 2)
        const exit = exits.findIndex(id => !G.cells[id].obstacle)
        ctx.random.Number = () => (exit + 0.1) / exits.length
        useR1Card(G, ctx, grantCoconut(G))
        r1Maneuver(G, ctx, to)
        expect(p.cellPosition).not.toBe(to)
        expect(p.energy).toBe(Math.min(5, energy + 2))
    }
})

test('saved Dynamic inventories remain 64 or 68 and Fixed never includes Coconut', () => {
    const { G } = fixture(2)
    delete G.dynamicDeckVersion
    expect(r1Inventory(G).reduce((sum, [, count]) => sum + count, 0)).toBe(64)
    G.dynamicDeckVersion = 1
    expect(r1Inventory(G).reduce((sum, [, count]) => sum + count, 0)).toBe(64)
    G.dynamicDeckVersion = 2
    expect(r1Inventory(G).map(([, count]) => count)).toEqual([8,8,6,7,2,4,5,4,4,3,2,4,4,4,3])
    expect(r1Inventory(fixture(2, false).G).some(([card]) => card.Name === 'Coconut')).toBe(false)
})

test('52-card Dominion recycles only discarded identities and preserves board cards', () => {
    const { G, ctx } = fixture(7)
    const stone = G.deck.splice(G.deck.findIndex(c => c.Name === 'Stone'), 1)[0]
    G.cells[G.activeCellIds.find(id => id > 7 && id < 28)].obstacle = stone
    G.discardedCards = G.deck.splice(0)
    const expectedDraw = G.discardedCards[G.discardedCards.length - 1]
    G.turn = 2
    beginR1Turn(G, ctx)
    expect(G.players[0].cards).toContain(expectedDraw)
    expect(G.discardedCards).toHaveLength(0)
    expect(G.cells.some(c => c.obstacle === stone)).toBe(true)
    const all = [...G.deck, ...G.discardedCards, ...Object.values(G.players).flatMap(p => [...p.cards, ...p.activeCard]),
        ...G.cells.flatMap(c => c.obstacle?.id !== undefined ? [c.obstacle] : [])]
    expect(all).toHaveLength(52)
    expect(new Set(all.map(c => c.id)).size).toBe(52)
})
