import test from 'node:test'
import assert from 'node:assert/strict'
import { createBirdFlight, birdFlightPath } from './birdFlight.mjs'

const rng = seed => () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
}

test('randomized paths remain in the sky and have continuous tangents', () => {
    for (let seed=1; seed<=200; seed++) for (let index=0; index<4; index++) {
        const flight = createBirdFlight(index,true,rng(seed))
        const { segments } = flight
        assert.ok(flight.duration >= 120)
        assert.ok(flight.delay < 0 && flight.delay > -flight.duration)
        assert.equal(flight.returning,index>=2)
        assert.ok(segments[0].start[0] < 0 || segments[0].start[0] > 1)
        const end = segments.at(-1).end
        assert.ok(end[0] < 0 || end[0] > 1)
        assert.ok(segments.every(segment => [segment.start,segment.c1,segment.c2,segment.end].every(point => point[1] > .025 && point[1] < .35)))
        for (let i=1;i<segments.length;i++) {
            const a = segments[i-1], b = segments[i]
            assert.deepEqual(a.end,b.start)
            for(let k=0;k<2;k++) assert.ok(Math.abs((a.end[k]-a.c2[k])-(b.c1[k]-b.start[k])) < 1e-10)
        }
        if (flight.returning) {
            assert.equal(end[0],segments[0].start[0])
            assert.ok(segments.some(s => s.end[0]>s.start[0]))
            assert.ok(segments.some(s => s.end[0]<s.start[0]))
        } else assert.notEqual(end[0],segments[0].start[0])
        for (const [width,height] of [[320,568],[1440,900],[780,320]]) {
            const path = birdFlightPath(segments,width,height)
            assert.match(path,/^M -?\d/)
            assert.equal(path.split(' C ').length-1,segments.length)
            assert.ok(!/NaN|Infinity/.test(path))
        }
    }
})

test('new routes vary and wait offscreen before beginning', () => {
    const random = rng(33)
    const flights = Array.from({length:50},() => createBirdFlight(0,false,random))
    assert.ok(flights.some(f=>f.returning) && flights.some(f=>!f.returning))
    assert.ok(flights.some(f=>f.direction===1) && flights.some(f=>f.direction===-1))
    assert.ok(flights.every(f=>f.delay>=8 && f.delay<=22))
    assert.ok(new Set(flights.map(f=>birdFlightPath(f.segments,1440,900))).size===50)
})
