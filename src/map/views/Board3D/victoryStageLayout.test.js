import { victoryBoardLayout, VICTORY_SCENERY_SCALE } from './victoryStageLayout'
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
