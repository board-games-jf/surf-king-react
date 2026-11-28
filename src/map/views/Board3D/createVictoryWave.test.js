import { victoryFoamWeight } from './createVictoryWave'
import { WAVE_HALF_WIDTH } from './victoryWaveProfile'
test('foam is bounded and fades into the tapered ends of the crest', () => {
  for(let x=-WAVE_HALF_WIDTH;x<=WAVE_HALF_WIDTH;x+=.1) for(let section=0;section<=14;section+=.1){
    const weight= victoryFoamWeight(x,section)
    expect(weight).toBeGreaterThanOrEqual(0)
    expect(weight).toBeLessThanOrEqual(1)
  }
  expect(victoryFoamWeight(0,7.15)).toBeGreaterThan(.5)
  expect(victoryFoamWeight(0,2)).toBe(0)
  expect(victoryFoamWeight(WAVE_HALF_WIDTH,7.15)).toBeCloseTo(0)
})
