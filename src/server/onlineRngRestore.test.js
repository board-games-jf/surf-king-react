/** @jest-environment node */

import { Client } from 'boardgame.io/client'
import { spawnSync } from 'child_process'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { SurfKingGame, setup as setupClassic, createCell, MOVE_DROP_IN } from '../game/SurfKingGame'
import { SurfKingR1, setupR1 } from '../game/r1/SurfKingR1'

const serialized = (value) => JSON.parse(JSON.stringify(value))

const classic = {
    ...SurfKingGame,
    seed: 'restore-spike-classic',
    setup: (ctx) => {
        const G = setupClassic(ctx)
        G.turn = 2
        G.currentMove = MOVE_DROP_IN
        G.players[0].cellPosition = 7
        G.players[1].cellPosition = 11
        G.players[0].energy = G.players[1].energy = 3
        G.cells[0] = createCell(0)
        G.cells[1] = createCell(1)
        G.cells[7] = createCell(7, undefined, G.players[0])
        G.cells[11] = createCell(11, undefined, G.players[1])
        return G
    },
    phases: {
        ...SurfKingGame.phases,
        phaseA: { ...SurfKingGame.phases.phaseA, start: false },
        phaseB: { ...SurfKingGame.phases.phaseB, start: true },
    },
}

const r1 = {
    ...SurfKingR1,
    seed: 'restore-spike-r1',
    setup: (ctx) => {
        const G = setupR1(ctx)
        G.turn = 2
        Object.values(G.players).forEach((player) => {
            player.cellPosition = 5
            player.energy = 3
        })
        return G
    },
}

test.each([
    ['Classic', classic, (client) => client.moves.dropIn(11)],
    ['R1', r1, (client) => client.moves.dropIn(5, 2, 1)],
])('%s restores serialized RNG state for a random-consuming combat', (_, game, move) => {
    const original = Client({ game, numPlayers: 2 })
    const restored = Client({ game, numPlayers: 2 })
    original.start()
    restored.start()
    try {
        const snapshot = serialized(original.store.getState())
        expect(snapshot.ctx.currentPlayer).toBe('0')
        restored.store.dispatch({ type: 'RESET', state: snapshot, clientOnly: true })
        move(original)
        move(restored)
        const first = serialized(original.store.getState())
        const replay = serialized(restored.store.getState())
        expect(first._stateID).toBeGreaterThan(snapshot._stateID)
        expect(first.plugins.random.data).not.toEqual(snapshot.plugins.random.data)
        expect(replay.G.atkDices).toEqual(first.G.atkDices)
        expect(replay.G.defDices).toEqual(first.G.defDices)
        expect(replay.plugins.random.data).toEqual(first.plugins.random.data)
        expect(replay.G).toEqual(first.G)
    } finally {
        original.stop()
        restored.stop()
    }
})

test.each([
    ['Classic', classic, (client) => client.moves.dropIn(11)],
    ['R1', r1, (client) => client.moves.dropIn(5, 2, 1)],
])('%s restores RNG after separate file writer and reader processes', (_, game, move) => {
    const directory = mkdtempSync(join(tmpdir(), 'surf-king-runtime-'))
    const writer = Client({ game, numPlayers: 2 })
    const reader = Client({ game, numPlayers: 2 })
    writer.start()
    reader.start()
    const script = `
        const fs = require('fs');
        const path = require('path').join(process.argv[1], 'snapshot.json');
        if (process.argv[2] === 'write') fs.writeFileSync(path, fs.readFileSync(0));
        else process.stdout.write(fs.readFileSync(path));
    `
    try {
        const snapshot = serialized(writer.store.getState())
        const write = spawnSync(process.execPath, ['-e', script, directory, 'write'], {
            input: JSON.stringify(snapshot),
            encoding: 'utf8',
            timeout: 10000,
        })
        if (write.status !== 0) throw new Error(write.stderr || String(write.error))
        const read = spawnSync(process.execPath, ['-e', script, directory, 'read'], {
            encoding: 'utf8',
            timeout: 10000,
        })
        if (read.status !== 0) throw new Error(read.stderr || String(read.error))
        const recovered = JSON.parse(read.stdout)
        expect(recovered).toEqual(snapshot)
        reader.store.dispatch({ type: 'RESET', state: recovered, clientOnly: true })
        move(writer)
        move(reader)
        const expected = serialized(writer.store.getState())
        const actual = serialized(reader.store.getState())
        expect(expected._stateID).toBeGreaterThan(snapshot._stateID)
        expect(expected.plugins.random.data).not.toEqual(snapshot.plugins.random.data)
        expect(actual.G).toEqual(expected.G)
        expect(actual.plugins.random.data).toEqual(expected.plugins.random.data)
    } finally {
        writer.stop()
        reader.stop()
        rmSync(directory, { recursive: true, force: true })
    }
})
