// Reversible review-only isolation of the actual weighted hand surface.
// No source vertex, inverse bind, material, bone or saved pose is modified.
export function handTriangleGroups(geometry, handBones, threshold = .35) {
  const { position, skinIndex, skinWeight } = geometry.attributes
  if (!position || !skinIndex || !skinWeight) return []
  const count = geometry.index ? geometry.index.count : position.count
  const get = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i), attribute.getW(i)]
  const selected = new Uint8Array(position.count)
  for (let i = 0; i < position.count; i++) {
    const ids = get(skinIndex, i), weights = get(skinWeight, i)
    selected[i] = weights.reduce((sum, weight, slot) => sum + (handBones.has(ids[slot]) ? weight : 0), 0) >= threshold ? 1 : 0
  }
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count, materialIndex: 0 }]
  const vertex = i => geometry.index ? geometry.index.getX(i) : i
  return groups.map(group => {
    const indices = []
    const start = Math.max(group.start, geometry.drawRange.start)
    const end = Math.min(group.start + group.count, geometry.drawRange.start + geometry.drawRange.count, count)
    for (let i = start; i + 2 < end; i += 3) {
      const triangle = [vertex(i), vertex(i + 1), vertex(i + 2)]
      if (triangle.some(index => selected[index])) indices.push(...triangle)
    }
    return { materialIndex: group.materialIndex, indices }
  }).filter(group => group.indices.length)
}

export function isolateHandSurface(display, wrist, ground) {
  const changes = []
  let triangles = 0
  display.traverse(mesh => {
    if (!mesh.isMesh) return
    const original = mesh.geometry
    const visible = mesh.visible
    const handBones = new Set()
    if (mesh.isSkinnedMesh) mesh.skeleton.bones.forEach((bone, index) => {
      let parent = bone
      while (parent && parent !== wrist) parent = parent.parent
      if (parent === wrist) handBones.add(index)
    })
    const groups = handBones.size ? handTriangleGroups(original, handBones) : []
    if (!groups.length) {
      mesh.visible = false
      changes.push(() => { mesh.visible = visible })
      return
    }
    const geometry = original.clone()
    const indices = groups.flatMap(group => group.indices)
    geometry.setIndex(indices)
    geometry.clearGroups()
    let offset = 0
    for (const group of groups) {
      geometry.addGroup(offset, group.indices.length, group.materialIndex)
      offset += group.indices.length
    }
    geometry.setDrawRange(0, indices.length)
    mesh.geometry = geometry
    mesh.visible = visible
    const culled = mesh.frustumCulled
    mesh.frustumCulled = false
    triangles += indices.length / 3
    changes.push(() => {
      mesh.geometry = original
      mesh.visible = visible
      mesh.frustumCulled = culled
      geometry.dispose()
    })
  })
  if (ground) {
    const visible = ground.visible
    ground.visible = false
    changes.push(() => { ground.visible = visible })
  }
  const restore = () => { while (changes.length) changes.pop()() }
  if (!triangles) { restore(); return null }
  return { triangles, restore }
}

export function handReviewFrame(THREE, wrist, geometry) {
  const centers = geometry.digits.flatMap(digit => digit.centers)
  const points = [[0, 0, 0], ...centers].map(point =>
    wrist.localToWorld(new THREE.Vector3().fromArray(point)))
  const box = new THREE.Box3().setFromPoints(points)
  const center = box.getCenter(new THREE.Vector3())
  // Include all reachable fingertip directions, not only the current pose.
  const radius = Math.max(...geometry.digits.map(digit => {
    const base = wrist.localToWorld(new THREE.Vector3().fromArray(digit.centers[0]))
    const endpoint = wrist.localToWorld(new THREE.Vector3().fromArray(digit.centers[0])
      .add(new THREE.Vector3(digit.length, 0, 0)))
    return base.distanceTo(center) + endpoint.distanceTo(base) + digit.radius * base.distanceTo(endpoint) / digit.length
  }), .02)
  const normal = new THREE.Vector3().fromArray(geometry.normal)
    .applyQuaternion(wrist.getWorldQuaternion(new THREE.Quaternion())).normalize()
  return { center, radius, normal }
}
