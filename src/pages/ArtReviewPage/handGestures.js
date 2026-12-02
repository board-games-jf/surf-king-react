// Reusable experimental preview offsets in degrees; not anatomical limits.
export const HAND_SIDES = ['Left', 'Right']
export const HAND_DIGITS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
export const HAND_GESTURES = ['open', 'fist', 'shaka', 'thumbsUp', 'victory', 'relaxed']

export function handGestureCurl(gesture, digit, joint) {
  if (!HAND_GESTURES.includes(gesture) || !HAND_DIGITS.includes(digit) ||
    !Number.isInteger(joint) || joint < 0 || joint > 2) return null
  const thumb = digit === 'Thumb'
  if (gesture === 'relaxed') return (thumb ? [8, 12, 8] : [18, 24, 14])[joint]
  const extended = gesture === 'open' ||
    (gesture === 'shaka' && (thumb || digit === 'Pinky')) ||
    (gesture === 'thumbsUp' && thumb) ||
    (gesture === 'victory' && (digit === 'Index' || digit === 'Middle'))
  return (extended ? [0, 0, 0] : thumb ? [20, 35, 30] : [55, 75, 45])[joint]
}
