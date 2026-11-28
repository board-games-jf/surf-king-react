import { sampleVictoryMotion, victoryStageAt, victoryClipRange, advanceVictoryTime, VICTORY_DURATION } from './victoryMotion'
test('continuous path slows to a stop, then raises the arm after standing', () => {
  let previous = sampleVictoryMotion(0)
  for (let time = 10; time <= VICTORY_DURATION; time += 10) {
    const pose = sampleVictoryMotion(time)
    expect(pose.z).toBeLessThanOrEqual(previous.z + 1e-9)
    expect(Math.hypot(pose.x - previous.x, pose.y - previous.y, pose.z - previous.z)).toBeLessThan(.1)
    expect(Object.values(pose).every(Number.isFinite)).toBe(true)
    previous = pose
  }
  expect(sampleVictoryMotion(4400).z).toBeCloseTo(-10.65)
  expect(sampleVictoryMotion(4400).gesture).toBe(0)
  expect(sampleVictoryMotion(6000).standing).toBe(1)
  expect(sampleVictoryMotion(6000).gesture).toBeGreaterThan(.85)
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
