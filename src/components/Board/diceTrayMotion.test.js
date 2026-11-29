import { DICE_FACES, rotatePoint, topOrientation, sampleTableDie, projectTableDie } from './diceTrayMotion'

test('every authoritative Classic and R1 result lands with its own face upward', () => {
    for (const classic of [false,true]) for(let i=0;i<6;i++) {
        const value=i+(classic?0:1)
        const face=DICE_FACES.find(f=>f.pips===i+1)
        const normal=rotatePoint(face.normal,topOrientation(value,classic,.43))
        expect(normal[1]).toBeCloseTo(1)
        expect(normal[0]).toBeCloseTo(0)
        expect(normal[2]).toBeCloseTo(0)
    }
})
test('rolling and resolved phases share the same initial settling pose', () => {
    for(const side of [-1,1]) for(let index=0;index<4;index++) {
        const base={side,index,count:4,many:true,classic:false,value:6}
        expect(sampleTableDie({...base,rolling:false,progress:0})).toEqual(sampleTableDie({...base,rolling:true,progress:1}))
    }
})
test('throws have visible bounce, valid polygons and bounded centers', () => {
    for(const side of [-1,1]) for(const count of [1,2,3,4]) for(let index=0;index<count;index++) {
        const base={side,index,count,many:count>2,classic:false,value:4}
        const frames=Array.from({length:51},(_,i)=>sampleTableDie({...base,rolling:true,progress:i/50}))
        expect(Math.max(...frames.map(f=>f.h))).toBeGreaterThan(50)
        for(const f of frames) {
            expect(Math.abs(f.x)).toBeLessThanOrEqual(260)
            const p=projectTableDie(f,false)
            expect(p.faces.length).toBeGreaterThanOrEqual(1)
            expect(p.faces.length).toBeLessThanOrEqual(3)
            expect(p.faces.every(face=>!face.outline.includes('NaN'))).toBe(true)
        }
    }
})
