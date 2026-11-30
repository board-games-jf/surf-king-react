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
  return {
    snapshot,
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
