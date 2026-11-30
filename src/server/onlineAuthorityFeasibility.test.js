/** @jest-environment node */
// Phase A test-only single-authority experiment. No production transport,
// credentials, storage adapter, or UI contract is selected by this fixture.
import http from 'http'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'
import { Client } from 'boardgame.io/client'
import { SurfKingGame } from '../game/SurfKingGame'
import { SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft, r1MoveTargets } from '../game/r1/SurfKingR1'
import { editionMoveTargets } from '../game/editionPresentation'

const definitions = [SurfKingGame, SurfKingR1, SurfKingR1Adaptive, SurfKingR1StrategicDraft]
const json = x => JSON.parse(JSON.stringify(x))
const seatForToken = token => ({ 'Bearer synthetic-seat-0': '0', 'Bearer synthetic-seat-1': '1' })[token]

// Tiny intentionally incomplete allowlist. Do not copy G, ctx, player/cell
// aliases, raw logs, plugin APIs, initial state or arbitrary event payloads.
function project(state, viewer) {
    const { G, ctx } = state
    return {
        revision: state._stateID, viewer, currentPlayer: ctx.currentPlayer,
        deckCount: G.deck.length, order: G.order.slice(),
        cells: G.cells.map(c => ({ position: c.position, obstacle: c.obstacle?.Name ?? null })),
        players: Object.fromEntries(Object.entries(G.players).map(([id, p]) => [id, {
            position: p.position, cellPosition: p.cellPosition, energy: p.energy,
            handCount: p.cards.length, ...(id === viewer ? { hand: p.cards.map(c => ({ name: c.Name })) } : {}),
        }])),
    }
}

// A different Node process opens the same private file on every operation.
// Single writer, fsync temp file + rename + fsync directory on Linux CI.
// This does not select a database or prove crash/power-loss or distributed durability.
const worker = `
const fs = require('fs')
const path = require('path')
const [file, op] = process.argv.slice(1)
if (op === 'read') {
    process.stdout.write(fs.readFileSync(file, 'utf8'))
} else {
    const body = fs.readFileSync(0, 'utf8')
    JSON.parse(body)
    const tmp = file + '.next'
    const fd = fs.openSync(tmp, 'w', 0o600)
    try { fs.writeFileSync(fd, body); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
    if (op === 'fail-before-rename') process.exit(23)
    fs.renameSync(tmp, file)
    const dir = fs.openSync(path.dirname(file), 'r')
    try { fs.fsyncSync(dir) } finally { fs.closeSync(dir) }
}
`
function fileOperation(file, op, record) {
    return spawnSync(process.execPath, ['-e', worker, file, op], {
        input: record ? JSON.stringify(record) : undefined,
        encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 10000,
    })
}
function read(file) {
    const result = fileOperation(file, 'read')
    if (result.status !== 0) throw Error('Fixture read failed')
    return JSON.parse(result.stdout)
}
function firstIntent(game, state) {
    const { G, ctx } = state
    if (G.draft) return { move: 'chooseStart', args: [G.draft.available[0]] }
    if (game.name === SurfKingGame.name) return { move: 'maneuver', args: [G.players[ctx.currentPlayer].cellPosition, editionMoveTargets(G, ctx)[0]] }
    return { move: 'quickManeuver', args: [r1MoveTargets({ ...G, currentMove: 'maneuver' }, ctx)[0]] }
}
function execute(game, state, intent) {
    const client = Client({ game, numPlayers: 2, debug: false })
    client.start()
    try {
        client.store.dispatch({ type: 'RESET', state: json(state), clientOnly: true })
        client.moves[intent.move](...intent.args)
        return json(client.store.getState())
    } finally { client.stop() }
}
function request(origin, viewer, body) {
    return new Promise((resolve, reject) => {
        const payload = body === undefined ? null : JSON.stringify(body)
        const req = http.request(origin, { method: payload === null ? 'GET' : 'POST',
            agent: false, headers: { ...(viewer == null ? {} : { Authorization: 'Bearer synthetic-seat-' + viewer }),
                ...(payload === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }) } },
        res => {
            let raw = ''
            res.setEncoding('utf8')
            res.on('data', chunk => { raw += chunk })
            res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(raw) }) } catch (e) { reject(e) } })
            res.on('error', reject)
        })
        req.on('error', reject)
        req.setTimeout(10000, () => req.destroy(Error('Fixture request timeout')))
        req.end(payload || undefined)
    })
}
function startFixture(game, file) {
    let fail = false
    const server = http.createServer((req, res) => {
        const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
        const viewer = seatForToken(req.headers.authorization)
        if (viewer === undefined) { reply(403, { code: 'forbidden' }); return }
        let raw = ''
        req.on('data', chunk => { raw += chunk })
        req.on('end', () => {
            try {
                const current = read(file)
                if (req.method === 'GET') { reply(200, project(current.state, viewer)); return }
                const command = JSON.parse(raw)
                // Test just the known first public intent; this is not a general
                // command validator or a second set of game rules.
                if (!command || Object.keys(command).sort().join(',') !== 'args,id,move,revision' ||
                    typeof command.id !== 'string' || !Array.isArray(command.args)) { reply(400, { code: 'shape' }); return }
                const receipt = current.receipts.find(r => r.id === command.id && r.actor === viewer)
                if (receipt) {
                    const same = JSON.stringify(receipt.command) === JSON.stringify(command)
                    reply(same ? 200 : 409, same ? { revision: receipt.revision } : { code: 'receipt-conflict' })
                    return
                }
                if (current.state.ctx.currentPlayer !== viewer) { reply(403, { code: 'wrong-seat' }); return }
                if (current.state._stateID !== command.revision) { reply(409, { code: 'stale' }); return }
                const intent = firstIntent(game, current.state)
                if (command.move !== intent.move || JSON.stringify(command.args) !== JSON.stringify(intent.args)) { reply(400, { code: 'invalid' }); return }
                const candidate = execute(game, current.state, intent)
                if (candidate._stateID <= current.state._stateID) { reply(400, { code: 'rejected' }); return }
                const revision = candidate._stateID
                const record = { state: candidate,
                    events: [...current.events, { revision, actor: viewer }],
                    receipts: [...current.receipts, { id: command.id, actor: viewer, command, revision }] }
                const written = fileOperation(file, fail ? 'fail-before-rename' : 'write', record)
                if (written.status !== 0) { reply(503, { code: 'write-failed' }); return }
                // No newer revision is acknowledged until the single file commit completes.
                reply(200, { revision })
            } catch (e) { reply(500, { code: 'fixture-error' }) }
        })
    })
    return { server, failNext: () => { fail = true }, allowWrites: () => { fail = false } }
}
async function listen(fixture) {
    await new Promise((resolve, reject) => {
        fixture.server.once('error', reject)
        fixture.server.listen(0, '127.0.0.1', resolve)
    })
    return 'http://127.0.0.1:' + fixture.server.address().port
}
async function close(fixture) {
    if (fixture?.server.listening) await new Promise(resolve => fixture.server.close(resolve))
}

test.each(definitions.map(game => [game.name, game]))('%s: scoped HTTP views and commit-before-ack across storage processes', async (_, definition) => {
    const game = { ...definition, seed: 'authority-feasibility' }
    const client = Client({ game, numPlayers: 2, debug: false })
    client.start()
    const state = json(client.store.getState())
    client.stop()
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'surf-king-phase-a-'))
    const file = path.join(dir, 'match.json')
    let fixture
    try {
        const initial = { state, events: [], receipts: [] }
        expect(fileOperation(file, 'write', initial).status).toBe(0)
        fixture = startFixture(game, file)
        let origin = await listen(fixture)
        for (const seat of ['0', '1']) {
            const response = await request(origin, seat)
            expect(response.status).toBe(200)
            expect(response.body).toEqual(project(state, seat))
            expect(response.body.players[seat].hand).toEqual(state.G.players[seat].cards.map(c => ({ name: c.Name })))
            expect(response.body.players[seat === '0' ? '1' : '0']).not.toHaveProperty('hand')
            expect(response.body).not.toHaveProperty('G')
            expect(response.body).not.toHaveProperty('plugins')
            expect(response.body).not.toHaveProperty('deck')
            expect(response.body).not.toHaveProperty('log')
            expect(response.body).not.toHaveProperty('initialState')
            expect(response.body.cells.every(c => Object.keys(c).sort().join(',') === 'obstacle,position')).toBe(true)
        }
        expect((await request(origin, null)).status).toBe(403)
        const actor = state.ctx.currentPlayer
        const opponent = actor === '0' ? '1' : '0'
        const command = { id: 'command-1', revision: state._stateID, ...firstIntent(game, state) }
        expect((await request(origin, opponent, command)).status).toBe(403)
        expect((await request(origin, actor, { ...command, playerID: opponent })).status).toBe(400)
        expect((await request(origin, actor, { ...command, revision: command.revision + 1 })).status).toBe(409)
        expect((await request(origin, actor, { ...command, args: [-999] })).status).toBe(400)
        expect(read(file)).toEqual(initial)
        fixture.failNext()
        expect(await request(origin, actor, command)).toEqual({ status: 503, body: { code: 'write-failed' } })
        expect(read(file)).toEqual(initial)
        expect((await request(origin, actor)).body.revision).toBe(state._stateID)
        fixture.allowWrites()
        const accepted = await request(origin, actor, command)
        expect(accepted.status).toBe(200)
        expect(accepted.body.revision).toBeGreaterThan(state._stateID)
        const committed = read(file)
        expect(committed.state).toEqual(execute(game, state, firstIntent(game, state)))
        expect(committed.events).toEqual([{ revision: accepted.body.revision, actor }])
        expect(committed.receipts).toHaveLength(1)
        await close(fixture)
        fixture = startFixture(game, file)
        origin = await listen(fixture)
        expect((await request(origin, opponent)).body).toEqual(project(committed.state, opponent))
        expect(await request(origin, actor, command)).toEqual(accepted)
        expect((await request(origin, actor, { ...command, args: [-999] })).status).toBe(409)
        expect(read(file)).toEqual(committed)
        // Recreate the client from persisted full state; the next legal move
        // agrees with a separate uninterrupted candidate, including RNG.
        if (!committed.state.ctx.gameover && committed.state.G.winner == null) {
            const next = firstIntent(game, committed.state)
            // The first-intent helper is only characterized for an initial or
            // fresh movement/draft phase; do not assume all follow-up phases.
            if (next.args.every(Number.isInteger)) {
                const fresh = read(file).state
                expect(execute(game, fresh, next)).toEqual(execute(game, committed.state, next))
            }
        }
    } finally {
        await close(fixture)
        fs.rmSync(dir, { recursive: true, force: true })
    }
}, 30000)
