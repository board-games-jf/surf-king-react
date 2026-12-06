import { DICE_FACES, rotatePoint, topOrientation, sampleTableDie, projectTableDie, confrontationPose } from './diceTrayMotion'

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

test('paired dice approach contact, recoil and remain close without changing their faces; unmatched dice stay put', () => {
    const left = sampleTableDie({side:-1,index:0,count:2,many:false,value:4,classic:false,rolling:false,progress:1})
    const right = sampleTableDie({side:1,index:0,count:1,many:false,value:5,classic:false,rolling:false,progress:1})
    const args = {index:0,pairCount:1,outcome:'loss',progress:.18+.45*.68}
    const a=confrontationPose(left,{...args,side:-1}), b=confrontationPose(right,{...args,side:1})
    expect(a.x).toBeCloseTo(-left.half*1.12); expect(b.x).toBeCloseTo(right.half*1.12)
    expect(a.angles).toEqual(left.angles); expect(b.angles).toEqual(right.angles)
    const endA=confrontationPose(left,{...args,side:-1,progress:1})
    const endB=confrontationPose(right,{...args,side:1,progress:1})
    expect(endA.x).toBeGreaterThan(left.x)
    expect(endB.x).toBeLessThan(right.x)
    expect(endB.x-endA.x).toBeLessThan(3*left.half)
    expect(endA.z).toBe(endB.z)
    expect(endA.h).toBe(0)
    expect(endA.angles).toEqual(left.angles)
    expect(confrontationPose(left,{...args,side:-1,progress:.9})).toEqual(endA)
    expect(confrontationPose(left,{...args,side:-1,index:1})).toBe(left)
})


test('multiple settled pairs occupy distinct lanes and retain their recorded faces', () => {
    for (const pairCount of [2,3,4]) {
        const pairs = Array.from({length:pairCount},(_,index) => [-1,1].map(side => {
            const pose = sampleTableDie({side,index,count:pairCount,many:pairCount>2,value:4,classic:false,rolling:false,progress:1})
            const result = confrontationPose(pose,{side,index,pairCount,outcome:index%2 ? 'loss' : 'win',progress:1})
            expect(result.angles).toEqual(pose.angles)
            return result
        }))
        for (let i=1;i<pairs.length;i++) expect(pairs[i][0].x-pairs[i-1][1].x).toBeGreaterThan(3*pairs[i][0].half)
    }
})
