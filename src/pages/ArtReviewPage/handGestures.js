// Experimental hand-relative offsets; visual acceptance is required per asset.
// X curls toward the palm after handedness correction, Y twists, Z spreads.
export const HAND_SIDES = ['Left', 'Right']
export const HAND_DIGITS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
export const HAND_GESTURES = ['open', 'fist', 'shaka', 'thumbsUp', 'victory', 'relaxed']

const FINGER_FIST = {
  Index: [65, 85, 45], Middle: [70, 85, 45],
  Ring: [75, 85, 45], Pinky: [75, 80, 40]
}
const THUMB = {
  open: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
  fist: [[28, 22, -32], [32, 0, 0], [20, 0, 0]],
  shaka: [[-5, 0, 18], [0, 0, 0], [0, 0, 0]],
  thumbsUp: [[0, 0, 12], [0, 0, 0], [0, 0, 0]],
  victory: [[22, 18, -28], [30, 0, 0], [15, 0, 0]],
  relaxed: [[10, 5, -8], [12, 0, 0], [8, 0, 0]]
}

export function handGestureAngles(gesture, digit, joint, side, direction = 1) {
  if (!HAND_GESTURES.includes(gesture) || !HAND_DIGITS.includes(digit) ||
    !HAND_SIDES.includes(side) || !Number.isInteger(joint) || joint < 0 || joint > 2) return null
  const handedness = side === 'Left' ? 1 : -1
  const flexion = handedness * (direction < 0 ? -1 : 1)
  let curl = 0, twist = 0, spread = 0
  if (digit === 'Thumb') {
    [curl, twist, spread] = THUMB[gesture][joint]
  } else if (gesture === 'relaxed') {
    curl = [18, 24, 14][joint] + (HAND_DIGITS.indexOf(digit) - 1) * 2
  } else if (gesture === 'shaka' && digit === 'Pinky') {
    spread = joint === 0 ? -16 : 0
  } else if (gesture === 'victory' && (digit === 'Index' || digit === 'Middle')) {
    spread = joint === 0 ? (digit === 'Index' ? 12 : -12) : 0
  } else if (gesture !== 'open') {
    curl = FINGER_FIST[digit][joint]
  }
  return [curl ? flexion * curl : 0, twist ? handedness * twist : 0, spread]
}
