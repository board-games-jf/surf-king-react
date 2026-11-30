import { DIE_BEVELS, DIE_RADIUS, dieLighting } from './diceTrayGeometry'
import { DICE_FACES, sampleTableDie, projectTableDie } from './diceTrayMotion'

test('rounded mesh has complete edge and corner coverage inside the original die envelope', () => {
    expect(DIE_BEVELS).toHaveLength(108)
    for(const patch of DIE_BEVELS) {
        expect(Math.hypot(...patch.normal)).toBeCloseTo(1)
        for(const p of patch.vertices) {
            expect(Math.max(...p.map(Math.abs))).toBeLessThanOrEqual(1+1e-10)
            expect(Math.hypot(...p.map(v=>Math.max(0,Math.abs(v)-(1-DIE_RADIUS))))).toBeCloseTo(DIE_RADIUS)
        }
    }
})
test('lighting is bounded and the upper face receives more light than the lower face', () => {
    expect(dieLighting([0,1,0]).shade).toBeGreaterThan(dieLighting([0,-1,0]).shade)
    for(const face of DICE_FACES) {
        const {shade,shine}=dieLighting(face.normal)
        expect(shade).toBeGreaterThan(0)
        expect(shade+shine).toBeLessThan(1.3)
    }
})
test('both editions retain exact recessed pip counts on all authoritative top faces', () => {
    for(const classic of [false,true]) for(let i=0;i<6;i++) {
        const value=i+(classic?0:1)
        const pose=sampleTableDie({side:-1,index:0,count:1,many:false,value,classic,rolling:false,progress:1})
        const projected=projectTableDie(pose,classic)
        const index=DICE_FACES.findIndex(f=>f.pips===i+1)
        const top=projected.faces.find(f=>f.index===index)
        expect(top.dots).toHaveLength(value)
        expect(projected.bevels.length).toBeGreaterThan(0)
        expect(top.dots.every(d=>d.rim!==d.well)).toBe(true)
    }
})
