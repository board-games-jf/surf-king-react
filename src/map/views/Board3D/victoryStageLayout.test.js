import { victoryBoardLayout, VICTORY_SCENERY_SCALE, fitVictoryFrame, victoryFrameRightEdge } from './victoryStageLayout'
import { getPremiumBoardShape } from './premiumSurfboardProof'

test.each([1.4,1.75,1.9])('board proportions follow the actual athlete height %s', height => {
  const lengths=['fish','shortboard','longboard'].map(type=>{
    const shape=getPremiumBoardShape(type)
    const layout=victoryBoardLayout(height,shape)
    expect(layout.burial/height).toBeCloseTo(.025)
    expect(layout.lean).toBeCloseTo(Math.PI/18)
    expect(layout.sideOffset).toBeGreaterThan(height*.43)
    return shape.length*layout.scale/height
  })
  expect(lengths[0]).toBeCloseTo(1.65/1.75)
  expect(lengths[1]).toBeCloseTo(1.82/1.75)
  expect(lengths[2]).toBeCloseTo(2.12/1.75)
})
test('studio scenery scales are smaller than normal board props',()=>{
  expect(Object.values(VICTORY_SCENERY_SCALE).every(v=>v>0&&v<1)).toBe(true)
})

test.each([.45,.7,1,1.5,2.4])('keeps the board and champion in frame at aspect %s', aspect => {
  const points=[{x:-1.35,y:-.85,z:.35},{x:-.75,y:1.15,z:.3},{x:.7,y:1.25,z:-.2},{x:.45,y:-.85,z:.1}]
  for(const time of [4400,5200,6200,7000,8400]){
    const edge=victoryFrameRightEdge(time)
    const fit=fitVictoryFrame(points,36,aspect,4,edge)
    const tanY=Math.tan(Math.PI/10),tanX=tanY*aspect
    for(const point of points){
      const depth=fit.distance-point.z
      const x=(point.x-fit.right)/(depth*tanX),y=(point.y-fit.up)/(depth*tanY)
      expect(depth).toBeGreaterThan(0)
      expect(x).toBeGreaterThanOrEqual(-.900001)
      expect(x).toBeLessThanOrEqual(edge+.000001)
      expect(Math.abs(y)).toBeLessThanOrEqual(.880001)
    }
  }
})
test('invalid height uses a finite human-scale fallback', () => {
  expect(victoryBoardLayout(NaN,getPremiumBoardShape('fish')).scale).toBe(1)
})
