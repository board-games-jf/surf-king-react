/** @jest-environment node */

// Phase A characterization ONLY: exercise the unmodified stock server with
// synthetic lobby seats. A passing leak assertion is evidence of a blocker,
// never a privacy/security acceptance test for the online alpha.
import http from 'http'
import { Server } from 'boardgame.io/server'
import { io } from 'socket.io-client'
import { SurfKingGame } from '../game/SurfKingGame'
import { CardEnergyX2 } from '../game/Cards'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, r1MoveTargets } from '../game/r1/SurfKingR1'
import { editionMoveTargets } from '../game/editionPresentation'

const definitions = [SurfKingGame, SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft]
const clone = (value) => JSON.parse(JSON.stringify(value))

function post(origin, path, body) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body)
        const request = http.request(
            origin + path,
            {
                method: 'POST',
                agent: false,
                headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
            },
            (response) => {
                let data = ''
                response.setEncoding('utf8')
                response.on('data', (chunk) => {
                    data += chunk
                })
                response.on('end', () => {
                    if (response.statusCode !== 200) {
                        reject(new Error('Lobby HTTP status ' + response.statusCode))
                        return
                    }
                    try {
                        resolve(JSON.parse(data))
                    } catch (error) {
                        reject(error)
                    }
                })
                response.on('error', reject)
            }
        )
        request.setTimeout(5000, () => request.destroy(new Error('Lobby HTTP timeout')))
        request.on('error', reject)
        request.end(payload)
    })
}

function nextEvent(emitter, name, predicate = () => true) {
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            clearTimeout(timer)
            emitter.off(name, receive)
        }
        const receive = (...args) => {
            if (!predicate(...args)) return
            cleanup()
            resolve(args)
        }
        const timer = setTimeout(() => {
            cleanup()
            reject(new Error('Timed out waiting for ' + name))
        }, 5000)
        emitter.on(name, receive)
    })
}

function firstIntent(game, state) {
    const { G, ctx } = state
    if (G.draft) return { type: 'chooseStart', args: [G.draft.available[0]] }
    if (game.name === SurfKingGame.name) {
        const target = editionMoveTargets(G, ctx)[0]
        if (target === undefined) throw new Error('Classic fixture has no legal initial move')
        return { type: 'maneuver', args: [G.players[ctx.currentPlayer].cellPosition, target] }
    }
    const target = r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx)[0]
    if (target === undefined) throw new Error('R1 fixture has no legal initial move')
    return { type: 'quickManeuver', args: [target] }
}

describe('Phase A: stock boardgame.io network characterization (NOT a secure gateway)', () => {
    let server, running, origin
    const sockets = new Set()

    beforeAll(async () => {
        const flatfileDir = process.env.FLATFILE_DIR
        delete process.env.FLATFILE_DIR
        server = Server({
            games: definitions.map((game) => ({ ...game, seed: 'surf-king-phase-a' })),
            origins: ['http://127.0.0.1'],
        })
        if (flatfileDir !== undefined) process.env.FLATFILE_DIR = flatfileDir
        // koa-socket-2 forwards listen arguments; explicitly pin the ephemeral
        // socket to loopback. Never run the legacy publicly bindable entry.
        const listen = server.app.listen.bind(server.app)
        server.app.listen = (port, callback) => listen(port, '127.0.0.1', callback)
        running = await server.run(0)
        const address = running.appServer.address()
        expect(address.address).toBe('127.0.0.1')
        origin = 'http://127.0.0.1:' + address.port
    }, 15000)

    afterEach(() => {
        sockets.forEach((socket) => socket.disconnect())
        sockets.clear()
    })

    afterAll(async () => {
        if (running) await new Promise((resolve) => server.app._io.close(resolve))
    }, 15000)

    async function connect(game, matchID, seat, credentials) {
        const socket = io(origin + '/' + game.name, {
            forceNew: true,
            reconnection: false,
            autoConnect: false,
            transports: ['websocket'],
        })
        sockets.add(socket)
        const connected = nextEvent(socket, 'connect')
        socket.connect()
        await connected
        const packet = nextEvent(socket, 'sync', (id) => id === matchID)
        socket.emit('sync', matchID, seat, credentials, 2)
        return { socket, info: (await packet)[1] }
    }

    test('stock R1 update exposes a played private hand index to the opponent', async () => {
        const game = SurfKingR1
        const { matchID } = await post(origin, '/games/' + game.name + '/create', { numPlayers: 2, unlisted: true })
        const credentials = []
        for (const seat of ['0', '1']) {
            const joined = await post(origin, '/games/' + game.name + '/' + matchID + '/join', {
                playerID: seat,
                playerName: 'Test ' + seat,
            })
            credentials.push(joined.playerCredentials)
        }
        const state = clone(server.db.fetch(matchID, { state: true }).state)
        const actor = state.ctx.currentPlayer
        const opponent = actor === '0' ? '1' : '0'
        state.G.turn = 2
        state.G.players[actor].energy = 1
        state.G.players[actor].cards = [CardEnergyX2]
        server.db.setState(matchID, state)
        const player = await connect(game, matchID, actor, credentials[Number(actor)])
        const other = await connect(game, matchID, opponent, credentials[Number(opponent)])
        const update = nextEvent(other.socket, 'update', (id, next) => id === matchID && next._stateID > state._stateID)
        player.socket.emit(
            'update',
            {
                type: 'MAKE_MOVE',
                payload: { type: 'useCard', args: [0], playerID: actor, credentials: credentials[Number(actor)] },
            },
            state._stateID,
            matchID,
            actor
        )
        const [, , log] = await update
        expect(log[0].action.payload.args).toEqual([0])
    }, 15000)

    test('stock server publishes a candidate even when the state write is dropped', async () => {
        const game = SurfKingR1
        const { matchID } = await post(origin, '/games/' + game.name + '/create', { numPlayers: 2, unlisted: true })
        const joined = await post(origin, '/games/' + game.name + '/' + matchID + '/join', {
            playerID: '0',
            playerName: 'Test 0',
        })
        const client = await connect(game, matchID, '0', joined.playerCredentials)
        const before = clone(server.db.fetch(matchID, { state: true, log: true }))
        expect(before.state.ctx.currentPlayer).toBe('0')
        const intent = firstIntent(game, before.state)
        const queue = server.transport.getMatchQueue(matchID)
        const write = jest.spyOn(server.db, 'setState').mockImplementation(() => {})
        try {
            const update = nextEvent(
                client.socket,
                'update',
                (id, state) => id === matchID && state._stateID > before.state._stateID
            )
            const drained = nextEvent(queue, 'next')
            client.socket.emit(
                'update',
                {
                    type: 'MAKE_MOVE',
                    payload: {
                        type: intent.type,
                        args: intent.args,
                        playerID: '0',
                        credentials: joined.playerCredentials,
                    },
                },
                before.state._stateID,
                matchID,
                '0'
            )
            const [[, published]] = await Promise.all([update, drained])
            expect(write).toHaveBeenCalledTimes(1)
            const after = clone(server.db.fetch(matchID, { state: true, log: true }))
            expect(after.state._stateID).toBe(before.state._stateID)
            expect(after.state.G).toEqual(before.state.G)
            expect(after.log).toEqual(before.log)
            expect(published._stateID).toBeGreaterThan(after.state._stateID)
        } finally {
            write.mockRestore()
        }
    }, 15000)

    test.each(definitions.map((game) => [game.name, game]))(
        '%s: two real sockets, seat checks, stale revision and stock privacy gaps',
        async (_, game) => {
            const { matchID } = await post(origin, '/games/' + game.name + '/create', { numPlayers: 2, unlisted: true })
            const seats = []
            for (const seat of ['0', '1']) {
                const joined = await post(origin, '/games/' + game.name + '/' + matchID + '/join', {
                    playerID: seat,
                    playerName: 'Test ' + seat,
                })
                expect(joined.playerID).toBe(seat)
                expect(typeof joined.playerCredentials).toBe('string')
                seats.push(joined.playerCredentials)
            }
            expect(seats[0]).not.toBe(seats[1])

            const clients = await Promise.all(['0', '1'].map((seat, i) => connect(game, matchID, seat, seats[i])))
            expect(clients[0].socket.id).not.toBe(clients[1].socket.id)
            const fetchState = () => server.db.fetch(matchID, { state: true, log: true })
            const before = clone(fetchState())
            const actor = before.state.ctx.currentPlayer
            const opponent = actor === '0' ? '1' : '0'
            const revision = before.state._stateID
            const intent = firstIntent(game, before.state)
            for (const [seat, { info }] of clients.entries()) {
                expect(info.state._stateID).toBe(revision)
                // Known unsafe baseline: identity playerView leaks deck and opposing cards.
                expect(info.state.G.deck).toEqual(before.state.G.deck)
                expect(info.state.G.players[1 - seat].cards).toEqual(before.state.G.players[1 - seat].cards)
                // The stock sync filter also forwards unfiltered initialState.
                expect(info.initialState.plugins.random.data).toEqual(before.state.plugins.random.data)
                expect(info.initialState.G.deck).toEqual(before.state.G.deck)
            }
            // Even unlisted matches have a stock spectator sync path (no seat credentials).
            const spectator = await connect(game, matchID, null, null)
            expect(spectator.info.state.G.deck).toEqual(before.state.G.deck)

            const queue = server.transport.getMatchQueue(matchID)
            async function send(client, claimedSeat, credentials, expectedStateID, action, payloadSeat = claimedSeat) {
                // Wait for the real server queue, not an arbitrary sleep, before
                // inspecting storage. No production transport is modified.
                const drained = nextEvent(queue, 'next')
                client.socket.emit(
                    'update',
                    {
                        type: 'MAKE_MOVE',
                        payload: { type: action.type, args: action.args, playerID: payloadSeat, credentials },
                    },
                    expectedStateID,
                    matchID,
                    claimedSeat
                )
                await drained
            }
            await send(clients[Number(opponent)], actor, seats[Number(opponent)], revision, intent)
            expect(clone(fetchState())).toEqual(before)
            await send(clients[Number(actor)], actor, seats[Number(actor)], revision, intent, opponent)
            expect(clone(fetchState())).toEqual(before)
            await send(clients[Number(actor)], actor, seats[Number(actor)], revision, { ...intent, args: [-999] })
            const afterInvalid = clone(fetchState())
            expect(afterInvalid.state.G).toEqual(before.state.G)
            expect(afterInvalid.state.ctx).toEqual(before.state.ctx)
            expect(afterInvalid.state._stateID).toBe(revision)
            expect(afterInvalid.state.plugins.random.data).toEqual(before.state.plugins.random.data)
            expect(afterInvalid.log).toEqual(before.log)
            // Stock in-memory storage retains transient plugin APIs after an invalid move.
            expect(afterInvalid.state.plugins.random.api).toBeDefined()
            await send(clients[Number(actor)], actor, seats[Number(actor)], revision + 1, intent)
            expect(clone(fetchState())).toEqual(afterInvalid)
            await send(clients[Number(actor)], actor, seats[Number(actor)], revision, {
                type: 'notAnEditionMove',
                args: [],
            })
            expect(clone(fetchState())).toEqual(afterInvalid)

            const updates = [...clients, spectator].map(({ socket }) =>
                nextEvent(socket, 'update', (id, state) => id === matchID && state._stateID > revision)
            )
            const results = await Promise.all([
                ...updates,
                send(clients[Number(actor)], actor, seats[Number(actor)], revision, intent),
            ])
            const committed = clone(fetchState())
            expect(committed.state._stateID).toBeGreaterThan(revision)
            for (const [, state, log] of results.slice(0, 3)) {
                expect(state._stateID).toBe(committed.state._stateID)
                expect(state.G).toEqual(committed.state.G)
                // Stock log exposes unredacted move arguments to every subscriber.
                expect(log[0].action.payload.args).toEqual(intent.args)
            }
            await send(clients[Number(actor)], actor, seats[Number(actor)], revision, intent)
            expect(clone(fetchState())).toEqual(committed)

            clients[Number(actor)].socket.disconnect()
            const reconnected = await connect(game, matchID, actor, seats[Number(actor)])
            expect(reconnected.info.state._stateID).toBe(committed.state._stateID)
            expect(reconnected.info.state.G).toEqual(committed.state.G)
            expect(reconnected.info.log[0].action.payload.args).toEqual(intent.args)
            // This is same-process reconnection, not durable restart recovery.
        },
        30000
    )
})
