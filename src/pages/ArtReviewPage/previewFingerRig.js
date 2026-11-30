import { inferFingerBranches, redistributeHandInfluence } from './fingerGeometry'

const SIDES = ['Left', 'Right']
const tuple = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i), attribute.getW(i)]

// Extract the original rest mesh in hand-local coordinates. Weld duplicated
// UV-seam vertices for topology analysis, not for the rendered geometry.
function handGraph(THREE, meshes, skeleton, handIndex) {
  const samples = []
  const refs = []
  const local = new THREE.Vector3()
  let extent = 0
  for (const mesh of meshes) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes
    const map = new Int32Array(position.count).fill(-1)
    const matrix = skeleton.boneInverses[handIndex].clone().multiply(mesh.bindMatrix)
    for (let i = 0; i < position.count; i++) {
      const indices = tuple(skinIndex, i), weights = tuple(skinWeight, i)
      const influence = weights.reduce((sum, w, j) => sum + (indices[j] === handIndex ? w : 0), 0)
      if (influence < .5) continue
      local.fromBufferAttribute(position, i).applyMatrix4(matrix)
      const p = local.toArray()
      if (!p.every(Number.isFinite)) return null
      extent = Math.max(extent, local.length())
      map[i] = samples.length
      samples.push(p)
    }
    refs.push({ mesh, map })
  }
  if (!(extent > 0) || samples.length < 40 || samples.length > 150000) return null
  const tolerance = extent * .00002
  const points = [], adjacent = [], welded = new Map()
  const ids = new Int32Array(samples.length)
  samples.forEach((p, i) => {
    const key = p.map(value => Math.round(value / tolerance)).join(':')
    if (!welded.has(key)) {
      welded.set(key, points.length)
      points.push(p)
      adjacent.push(new Set())
    }
    ids[i] = welded.get(key)
  })
  for (const { mesh, map } of refs) {
    for (let i = 0; i < map.length; i++) if (map[i] >= 0) map[i] = ids[map[i]]
    const index = mesh.geometry.index
    const count = index ? index.count : map.length
    if (count % 3) return null
    const vertex = i => map[index ? index.getX(i) : i]
    for (let i = 0; i < count; i += 3) {
      const face = [vertex(i), vertex(i + 1), vertex(i + 2)]
      for (let k = 0; k < 3; k++) {
        const a = face[k], b = face[(k + 1) % 3]
        if (a >= 0 && b >= 0 && a !== b) {
          adjacent[a].add(b)
          adjacent[b].add(a)
        }
      }
    }
  }
  return { points, neighbors: adjacent.map(set => [...set]), refs }
}

function planHand(THREE, meshes, skeleton, side, nextIndex) {
  const handIndex = skeleton.bones.findIndex(bone => bone.name === side + 'Hand')
  if (handIndex < 0) return null
  const hand = skeleton.bones[handIndex]
  const graph = handGraph(THREE, meshes, skeleton, handIndex)
  if (!graph) return null
  const branches = inferFingerBranches(graph.points, graph.neighbors)
  if (!branches) return null
  const lateral = new THREE.Vector3().fromArray(branches[4].centers[3])
    .sub(new THREE.Vector3().fromArray(branches[1].centers[3])).normalize()
  if (lateral.lengthSq() < .5) return null
  const bones = [], inverses = [], assignments = new Map()
  for (const branch of branches) {
    let parent = hand
    let parentLocal = new THREE.Matrix4()
    const indices = []
    for (let j = 0; j < 3; j++) {
      const origin = new THREE.Vector3().fromArray(branch.centers[j])
      const y = new THREE.Vector3().fromArray(branch.centers[j + 1]).sub(origin).normalize()
      const x = lateral.clone().addScaledVector(y, -lateral.dot(y)).normalize()
      if (x.lengthSq() < .5 || y.lengthSq() < .5) return null
      const z = x.clone().cross(y).normalize()
      const handLocal = new THREE.Matrix4().makeBasis(x, y, z).setPosition(origin)
      const local = parentLocal.clone().invert().multiply(handLocal)
      const bone = new THREE.Bone()
      bone.name = side + 'Hand' + branch.name + (j + 1)
      local.decompose(bone.position, bone.quaternion, bone.scale)
      // Inverse binds derive from the imported hand inverse, never the current pose.
      const inverse = handLocal.clone().invert().multiply(skeleton.boneInverses[handIndex])
      indices.push(nextIndex + bones.length)
      bones.push({ bone, parent })
      inverses.push(inverse)
      parent = bone
      parentLocal = handLocal
    }
    for (const { id, t } of branch.vertices) assignments.set(id, { indices, t })
  }
  return { handIndex, bones, inverses, assignments, refs: graph.refs }
}

const hasFullHand = (bones, side) => ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
  .every(digit => [1, 2, 3].every(j => bones.some(bone =>
    bone.name === side + 'Hand' + digit + j || bone.name === side + 'Hand' + digit + '0' + j)))

// Preview-only augmentation of a locally owned GLB instance. No source asset,
// shared board actor, saved appearance or animation data is overwritten.
export function extendPreviewFingerRig(THREE, root) {
  const meshes = []
  root.traverse(node => { if (node.isSkinnedMesh) meshes.push(node) })
  const skeletons = [...new Set(meshes.map(mesh => mesh.skeleton))]
  if (skeletons.length !== 1) return { available: [], unsupported: SIDES.slice() }
  const skeleton = skeletons[0]
  if (!skeleton || skeleton.bones.length !== skeleton.boneInverses.length ||
    meshes.some(mesh => {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes
      return !position || !skinIndex || !skinWeight || skinIndex.itemSize !== 4 ||
        skinWeight.itemSize !== 4 || skinIndex.count !== position.count || skinWeight.count !== position.count
    })) return { available: [], unsupported: SIDES.slice() }
  const available = [], unsupported = [], plans = []
  let nextIndex = skeleton.bones.length
  for (const side of SIDES) {
    if (hasFullHand(skeleton.bones, side)) { available.push(side); continue }
    // A partial authored finger rig must not be overwritten.
    if (skeleton.bones.some(bone => bone.name.startsWith(side) && /thumb|index|middle|ring|pinky/i.test(bone.name))) {
      unsupported.push(side)
      continue
    }
    const plan = planHand(THREE, meshes, skeleton, side, nextIndex)
    if (!plan) { unsupported.push(side); continue }
    plans.push(plan)
    nextIndex += plan.bones.length
    available.push(side)
  }
  if (!plans.length) return { available, unsupported }

  // Prepare every replacement attribute before mutating the live rig.
  const replacements = []
  for (const mesh of meshes) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes
    const indices = new Uint16Array(skinIndex.count * 4)
    const weights = new Float32Array(skinWeight.count * 4)
    for (let i = 0; i < skinIndex.count; i++) {
      const ids = tuple(skinIndex, i), ws = tuple(skinWeight, i)
      for (const plan of plans) {
        const ref = plan.refs.find(entry => entry.mesh === mesh)
        const assignment = plan.assignments.get(ref.map[i])
        if (assignment) redistributeHandInfluence(ids, ws, plan.handIndex, assignment.indices, assignment.t)
      }
      indices.set(ids, i * 4)
      weights.set(ws, i * 4)
    }
    const geometry = mesh.geometry.clone()
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    replacements.push({ mesh, geometry, original: mesh.geometry })
  }
  for (const plan of plans) for (const { bone, parent } of plan.bones) parent.add(bone)
  root.updateMatrixWorld(true)
  const extended = new THREE.Skeleton(
    skeleton.bones.concat(plans.flatMap(plan => plan.bones.map(entry => entry.bone))),
    skeleton.boneInverses.concat(plans.flatMap(plan => plan.inverses))
  )
  for (const { mesh, geometry } of replacements) {
    mesh.geometry = geometry
    mesh.bind(extended, mesh.bindMatrix)
  }
  const retained = new Set()
  root.traverse(node => { if (node.geometry) retained.add(node.geometry) })
  for (const original of new Set(replacements.map(entry => entry.original))) {
    if (!retained.has(original)) original.dispose()
  }
  skeleton.dispose()
  return { available, unsupported }
}
