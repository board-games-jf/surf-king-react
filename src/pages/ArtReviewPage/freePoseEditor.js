import { HAND_DIGITS, HAND_GESTURES, HAND_SIDES, handGestureAngles } from './handGestures'
import { solveContactFist } from './contactFist'

// Temporary local-space offsets relative to the pose captured on entry.
export function createFreePoseEditor(THREE, root) {
  const entries = []
  const seen = new Set()
  root.traverse(node => {
    if (!node.isSkinnedMesh) return
    node.skeleton.bones.forEach(bone => {
      if (seen.has(bone)) return
      seen.add(bone)
      entries.push({ bone, neutral: bone.quaternion.clone(), angles: [0, 0, 0] })
    })
  })
  const joints = entries.map(({ bone }, id) => ({ id, name: bone.name || 'Joint ' + (id + 1) }))
  let selectedId = joints.length ? 0 : null
  let fistDiagnostics = {}
  const snapshot = () => ({
    joints, selectedId, angles: entries[selectedId]?.angles.slice() || [0, 0, 0]
  })
  const apply = entry => {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      ...entry.angles.map(THREE.MathUtils.degToRad), 'XYZ'
    ))
    entry.bone.quaternion.copy(entry.neutral).multiply(rotation)
    root.updateMatrixWorld(true)
  }
  const reset = entry => {
    entry.angles = [0, 0, 0]
    entry.bone.quaternion.copy(entry.neutral)
  }
  const handChains = side => HAND_DIGITS.map(digit => [1, 2, 3].map(j =>
    entries.find(entry => new RegExp('^' + side + 'Hand' + digit + '0?' + j + '$').test(entry.bone.name))))
  const targetSides = side => side === 'Both' ? HAND_SIDES : HAND_SIDES.filter(value => value === side)
  return {
    snapshot,
    fistDiagnostics: () => fistDiagnostics,
    selectedBone: () => entries[selectedId]?.bone,
    select(id) {
      if (Number.isInteger(id) && entries[id]) selectedId = id
      return snapshot()
    },
    setAxis(axis, degrees) {
      const entry = entries[selectedId]
      if (entry && Number.isInteger(axis) && axis >= 0 && axis < 3 && Number.isFinite(degrees)) {
        entry.angles[axis] = Math.max(-180, Math.min(180, degrees))
        apply(entry)
      }
      return snapshot()
    },
    applyHandGesture(side, gesture, direction = 1) {
      const sides = targetSides(side)
      if (!sides.length || !HAND_GESTURES.includes(gesture)) return snapshot()
      const plans = sides.map(value => ({ side: value, chains: handChains(value) }))
      // Bilateral gestures are atomic; never silently pose only one hand.
      if (plans.some(plan => plan.chains.some(chain => chain.some(entry => !entry)))) return snapshot()
      fistDiagnostics = {}
      plans.forEach(plan => {
        const sign = (typeof direction === 'object' && direction !== null ? direction[plan.side] : direction) < 0 ? -1 : 1
        const initial = plan.chains.map((chain, i) => chain.map((_, j) =>
          handGestureAngles(gesture, HAND_DIGITS[i], j, plan.side)))
        const wrist = entries.find(entry => entry.bone.name === plan.side + 'Hand')
        // Rest-space targets are independent of wrist/body posing and previous edits.
        const result = gesture === 'fist' && sign > 0
          ? solveContactFist(wrist?.bone.userData.previewFistGeometry, initial, plan.side) : null
        if (result) fistDiagnostics[plan.side] = result.diagnostics
        plan.chains.forEach((chain, i) => chain.forEach((entry, j) => {
          entry.angles = result?.angles[i][j] || handGestureAngles(gesture, HAND_DIGITS[i], j, plan.side, sign)
          apply(entry)
        }))
      })
      return snapshot()
    },
    resetHand(side) {
      const sides = targetSides(side)
      entries.filter(entry => sides.some(value => new RegExp('^' + value +
        'Hand(?:Thumb0?[123]|Index0?[123]|Middle0?[123]|Ring0?[123]|Pinky0?[123])?$').test(entry.bone.name))).forEach(reset)
      root.updateMatrixWorld(true)
      return snapshot()
    },
    resetJoint() {
      if (entries[selectedId]) reset(entries[selectedId])
      root.updateMatrixWorld(true)
      return snapshot()
    },
    resetAll() {
      entries.forEach(reset)
      root.updateMatrixWorld(true)
      return snapshot()
    }
  }
}
