import { HAND_DIGITS, HAND_GESTURES, HAND_SIDES, handGestureAngles } from './handGestures'
import { solveContactGesture } from './contactFist'

// Temporary local-space offsets relative to the pose captured on entry.
export function createFreePoseEditor(THREE, root) {
  const entries = []
  const seen = new Set(), meshes = []
  root.traverse(node => {
    if (!node.isSkinnedMesh) return
    meshes.push(node)
    node.skeleton.bones.forEach(bone => {
      if (seen.has(bone)) return
      seen.add(bone)
      entries.push({ bone, neutral: bone.quaternion.clone(), angles: [0, 0, 0] })
    })
  })
  const joints = entries.map(({ bone }, id) => ({ id, name: bone.name || 'Joint ' + (id + 1) }))
  let selectedId = joints.length ? 0 : null
  let fistDiagnostics = {}, gestureDiagnostics = {}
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
    gestureDiagnostics: () => gestureDiagnostics,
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
      gestureDiagnostics = {}
      plans.forEach(plan => {
        const sign = (typeof direction === 'object' && direction !== null ? direction[plan.side] : direction) < 0 ? -1 : 1
        const initial = plan.chains.map((chain, i) => chain.map((_, j) =>
          handGestureAngles(gesture, HAND_DIGITS[i], j, plan.side)))
        const wrist = entries.find(entry => entry.bone.name === plan.side + 'Hand')
        // Rest-space targets are independent of wrist/body posing and previous edits.
        const geometry = wrist?.bone.userData.previewFistGeometry
        const result = sign > 0 ? solveContactGesture(geometry, initial, plan.side, gesture) : null
        if (result && gesture === 'fist') fistDiagnostics[plan.side] = result.diagnostics
        plan.chains.forEach((chain, i) => chain.forEach((entry, j) => {
          entry.angles = result?.angles[i][j] || handGestureAngles(gesture, HAND_DIGITS[i], j, plan.side, sign)
          apply(entry)
        }))
        if (result) {
          gestureDiagnostics[plan.side] = result.diagnostics.map((diagnostic, i) => {
            const digit = geometry.digits[i]
            const centroid = band => {
              const center = new THREE.Vector3()
              let count = 0
              for (const mesh of meshes) {
                const indices = band === null
                  ? mesh.userData.previewFingerTips?.[plan.side]?.[digit.name] || []
                  : mesh.userData.previewFingerBands?.[plan.side]?.[digit.name]?.[band] || []
                for (const index of indices) {
                  const p = mesh.applyBoneTransform(index, new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, index))
                  center.add(wrist.bone.worldToLocal(mesh.localToWorld(p)))
                  count++
                }
              }
              return { center: count ? center.divideScalar(count) : null, count }
            }
            const tip = centroid(null)
            if (!tip.count) return { ...diagnostic, surface: null }
            const displacement = tip.center.clone().sub(new THREE.Vector3().fromArray(digit.centers[0]))
            const direction = diagnostic.direction ? new THREE.Vector3().fromArray(diagnostic.direction) : null
            const bands = [0, 1, 2].map(centroid)
            const centers = [...bands.map(band => band.center), tip.center]
            const segmentAlignment = direction && centers.every(Boolean) ? Math.min(...centers.slice(1).map((point, j) =>
              point.clone().sub(centers[j]).normalize().dot(direction))) : null
            const surfaceSegments = centers.every(Boolean) ? centers.slice(1).map((point, j) =>
              point.clone().sub(centers[j]).normalize()) : []
            const bend = surfaceSegments.length ? THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(
              surfaceSegments[0].dot(surfaceSegments[surfaceSegments.length - 1]), -1, 1))) : null
            return { ...diagnostic, surface: { samples: tip.count, extension: displacement.length() / digit.length,
              alignment: direction ? displacement.clone().normalize().dot(direction) : null,
              direction: displacement.clone().normalize().toArray(), bandSamples: bands.map(band => band.count), segmentAlignment, bend,
              palmOffset: displacement.dot(new THREE.Vector3().fromArray(geometry.normal)) / digit.length,
              contactError: tip.center.distanceTo(new THREE.Vector3().fromArray(diagnostic.target)) / digit.length } }
          })
        }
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
