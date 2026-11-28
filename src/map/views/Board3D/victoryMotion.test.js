import { sampleVictoryMotion, victoryFacingHeading, victoryTransitionOpacity, VICTORY_CUT, victoryStageAt, victoryClipRange, advanceVictoryTime, VICTORY_DURATION } from './victoryMotion'
import { shoreZ, sampleShoreHeight, BEACH_TOP_Y } from './coastalSurface'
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

test('the wave stays on the far side of the camera and disappears before dismount', () => {
  for (let time = 0; time < 4400; time += 25) {
    const m = sampleVictoryMotion(time)
    if (m.wave > 0) {
      expect(m.waveX * Math.sin(m.cameraTheta) + m.waveZ * Math.cos(m.cameraTheta)).toBeLessThan(-2.7)
      expect(m.dismount).toBe(0)
    }
  }
  expect(sampleVictoryMotion(3600).wave).toBe(0)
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
