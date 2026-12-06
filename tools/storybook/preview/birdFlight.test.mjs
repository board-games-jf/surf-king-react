import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createBirdFlight, birdFlightPath } from './birdFlight.mjs'
import { advanceScene, sunAt, tideAt, shoreAt, themeMix, WAVE_PERIOD, TIDE_AMPLITUDE, drawBeach } from '../../../src/components/CoastalHome/beachScene.mjs'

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

test('approved solar endpoints, slow waves and bounded shoreline', () => {
    assert.deepEqual(sunAt(themeMix('light')), {x:1080,y:170,radius:72})
    assert.deepEqual(sunAt(themeMix('dark')), {x:810,y:342,radius:52})
    assert.deepEqual(sunAt(.5), {x:945,y:256,radius:62})
    assert.equal(WAVE_PERIOD,23)
    assert.equal(TIDE_AMPLITUDE,7)
    for(let i=0;i<1000;i++) assert.ok(Math.abs(tideAt(i))<=7)
    for(let x=0;x<=1440;x+=12) assert.ok(shoreAt(x)>=663 && shoreAt(x)<=717)
})
test('theme interpolation preserves the clock; pause and reduced motion freeze water', () => {
    const start={time:3,mix:0}
    const moving=advanceScene(start,.033,1)
    assert.ok(moving.mix>0 && moving.mix<1)
    assert.ok(moving.time>start.time)
    const paused=advanceScene(moving,5,0,true)
    assert.deepEqual(paused,{time:moving.time,mix:0})
    const resumed=advanceScene(paused,60,1)
    assert.ok(resumed.time-paused.time<=.051)
    let scene=resumed
    for(let i=0;i<180;i++) scene=advanceScene(scene,1/30,1)
    assert.equal(scene.mix,1)
})
test('renderer emits finite geometry and a circular sun across supported viewports', () => {
    const previous=globalThis.Path2D
    globalThis.Path2D=class {
        constructor(path){assert.ok(!/NaN|Infinity|undefined/.test(path))}
    }
    try {
        for(const [width,height] of [[320,568],[780,320],[1440,900],[1920,1080]]) {
            for(const mix of [0,.5,1]){
                const arcs=[]
                const gradient={addColorStop:(offset,color)=>{assert.ok(offset>=0 && offset<=1);assert.ok(color)}}
                const context=new Proxy({}, {get(target,key){
                    if(key==='createLinearGradient'||key==='createRadialGradient')return (...args)=>{assert.ok(args.every(Number.isFinite));return gradient}
                    if(key==='arc')return (...args)=>{assert.ok(args.every(Number.isFinite));arcs.push(args)}
                    return target[key] || (()=>{})
                }})
                drawBeach(context,width,height,3,mix)
                const sun=sunAt(mix)
                assert.equal(arcs.length,1)
                assert.ok(Math.abs(arcs[0][0]-sun.x*width/1440)<1e-8)
                assert.ok(Math.abs(arcs[0][1]-sun.y*height/900)<1e-8)
                assert.ok(Math.abs(arcs[0][2]-sun.radius*Math.min(width/1440,height/900))<1e-8)
            }
        }
    } finally {globalThis.Path2D=previous}
})

test('BeachAmbient resolves its canvas component unambiguously on case-insensitive file systems', () => {
    const dir = new URL('../../../src/components/CoastalHome/', import.meta.url)
    const files = readdirSync(dir)
    const candidates = files.filter(name => /\.(?:mjs|js|jsx|ts|tsx)$/i.test(name))
    for (const basename of ['beachscenecanvas', 'beachscene']) {
        assert.equal(candidates.filter(name => name.replace(/\.[^.]+$/, '').toLowerCase() === basename).length, 1)
    }
    const source = readFileSync(new URL('BeachAmbient.js', dir), 'utf8')
    assert.match(source, /import BeachScene from '\.\/BeachSceneCanvas\.js'/)
    assert.ok(files.includes('BeachSceneCanvas.js'))
    assert.ok(files.includes('beachScene.mjs'))
})
