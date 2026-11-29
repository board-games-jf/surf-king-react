import { sampleVictoryMotion, sampleVictoryReveal, victoryFacingHeading, victoryTransitionOpacity, VICTORY_CUT, victoryStageAt, victoryClipRange, advanceVictoryTime, VICTORY_DURATION } from './victoryMotion'
import { shoreZ, sampleShoreHeight, BEACH_TOP_Y } from './coastalSurface'
import { sampleVictoryWave, sampleVictoryWaveFace, WAVE_RIDER_OFFSET, WAVE_HALF_WIDTH } from './victoryWaveProfile'
test('ride is continuous until the covered cut, then the hero is stationary', () => {
  let previous = sampleVictoryMotion(0)
  for (let time = 10; time <= VICTORY_DURATION; time += 10) {
    const pose = sampleVictoryMotion(time)
    if (time !== VICTORY_CUT) expect(Math.hypot(pose.x - previous.x, pose.y - previous.y, pose.z - previous.z)).toBeLessThan(.1)
    else expect(victoryTransitionOpacity(time)).toBe(1)
    expect(Object.values(pose).every(Number.isFinite)).toBe(true)
    previous = pose
  }
  expect(sampleVictoryMotion(4390).standing).toBe(0)
  expect(sampleVictoryMotion(4400).standing).toBe(1)
  expect(sampleVictoryMotion(6000).gesture).toBeGreaterThan(.85)
  expect(sampleVictoryMotion(7000).gesture).toBeGreaterThan(.85)
})
test('seeking is deterministic and reduced motion removes secondary effects', () => {
  expect(sampleVictoryMotion(4500)).toEqual(sampleVictoryMotion(4500))
  expect(sampleVictoryMotion(1000, true)).toMatchObject({ bank: 0, spray: 0, wave: 0, sway: 0 })
  expect([0, 10, 2400, 4400, 7000, 8400].map(victoryStageAt)).toEqual(['ready','wave','arrival','celebrate','result','result'])
})
test('clip playback respects speed, end and wrap without escaping the selected range', () => {
  const range = victoryClipRange('victory-arrival')
  expect(range).toEqual([2400,4400])
  expect(advanceVictoryTime(2500,500,2,range,false)).toBe(3500)
  expect(advanceVictoryTime(4300,500,1,range,false)).toBe(4400)
  expect(advanceVictoryTime(4300,500,1,range,true)).toBe(2800)
  expect(victoryClipRange('unknown')).toEqual([0,VICTORY_DURATION])
})

test('wave advances shoreward independently of the camera and supports the rider', () => {
  let prev=sampleVictoryMotion(0)
  for(let t=25;t<VICTORY_CUT;t+=25){
    const m=sampleVictoryMotion(t)
    expect(m.waveCenterX).toBe(prev.waveCenterX)
    expect(m.waveCenterZ).toBeLessThanOrEqual(prev.waveCenterZ)
    expect(m.waveCenterZ-m.z).toBeCloseTo(WAVE_RIDER_OFFSET)
    expect(m.y).toBeCloseTo(.13+sampleVictoryWaveFace(m.x-m.waveCenterX,m.z-m.waveCenterZ,m.wave).y)
    prev=m
  }
  expect(sampleVictoryMotion(3700).wave).toBe(0)
  expect(sampleVictoryWave(0,7).z).toBeLessThan(sampleVictoryWave(0,4).z)
  expect(sampleVictoryWave(WAVE_HALF_WIDTH,9).y).toBeCloseTo(0)
})
test('the champion is grounded, with no simulated pickup', () => {
  const x = -1.2
  expect(sampleShoreHeight(x, shoreZ(x) + 1)).toBe(0)
  expect(sampleShoreHeight(x, shoreZ(x) - 1)).toBe(BEACH_TOP_Y)
  const landed = sampleVictoryMotion(VICTORY_CUT)
  expect(landed.hero).toBe(1)
  expect(landed.y + .072).toBeCloseTo(BEACH_TOP_Y)
  expect(landed.carry).toBe(0)
  expect(landed.gesture).toBe(0)
  expect(victoryTransitionOpacity(VICTORY_CUT, true)).toBe(0)
  expect(victoryTransitionOpacity(4770)).toBe(0)
})
test.each([-Math.PI, -1, 0, 1, Math.PI])('faces the camera for anatomical yaw %s', yaw => {
  const cameraYaw = .3
  const heading = victoryFacingHeading(1.5, yaw, cameraYaw, 1)
  expect(Math.cos(heading + yaw - cameraYaw)).toBeCloseTo(1)
})

test('champion reveal is staggered, seekable and reduced-motion safe', () => {
  expect(sampleVictoryReveal(6999)).toEqual({backdrop:0,emblem:0,title:0,name:0})
  expect(sampleVictoryReveal(7350).emblem).toBeGreaterThan(sampleVictoryReveal(7350).name)
  expect(sampleVictoryReveal(8400)).toEqual({backdrop:1,emblem:1,title:1,name:1})
  expect(sampleVictoryReveal(7000,true)).toEqual(sampleVictoryReveal(8400))
})
