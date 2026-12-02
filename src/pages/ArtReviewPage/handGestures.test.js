import { HAND_SIDES, HAND_DIGITS, HAND_GESTURES, handGestureAngles } from './handGestures'

test('each preset has finite offsets, mirrored flexion and independent reversal', () => {
  for (const gesture of HAND_GESTURES) for (const digit of HAND_DIGITS) for (let j = 0; j < 3; j++) {
    const left = handGestureAngles(gesture, digit, j, 'Left')
    const right = handGestureAngles(gesture, digit, j, 'Right')
    expect(left.every(Number.isFinite)).toBe(true)
    expect(right).toEqual([left[0] ? -left[0] : 0, left[1] ? -left[1] : 0, left[2]])
    for (const side of HAND_SIDES) {
      const regular = handGestureAngles(gesture, digit, j, side)
      expect(handGestureAngles(gesture, digit, j, side, -1)).toEqual([
        regular[0] ? -regular[0] : 0, regular[1], regular[2]
      ])
    }
  }
})

test('opposition, spread and extension distinguish the six gestures', () => {
  const angles = (gesture, digit, j = 0) => handGestureAngles(gesture, digit, j, 'Left')
  expect(angles('open', 'Thumb')).toEqual([0, 0, 0])
  expect(angles('fist', 'Thumb')[2]).toBeLessThan(0)
  expect(angles('fist', 'Thumb')[1]).toBeGreaterThan(0)
  expect(angles('shaka', 'Thumb')[2]).toBeGreaterThan(0)
  expect(angles('shaka', 'Pinky')[2]).toBeLessThan(0)
  expect(angles('shaka', 'Index')[0]).toBeGreaterThan(0)
  expect(angles('thumbsUp', 'Thumb')[0]).toBe(0)
  expect(angles('thumbsUp', 'Pinky')[0]).toBeGreaterThan(0)
  expect(angles('victory', 'Index')[2]).toBeGreaterThan(0)
  expect(angles('victory', 'Middle')[2]).toBeLessThan(0)
  expect(angles('victory', 'Ring')[0]).toBeGreaterThan(0)
  expect(angles('relaxed', 'Index')[0]).toBeLessThan(angles('fist', 'Index')[0])
  expect(handGestureAngles('unknown', 'Index', 0, 'Left')).toBeNull()
})
