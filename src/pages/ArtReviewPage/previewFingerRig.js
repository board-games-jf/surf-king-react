import { inferFingerBranches, redistributeHandInfluence } from './fingerGeometry'
import { buildContactGeometry } from './contactFist'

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

function planHand(THREE, meshes, skeleton, side, nextIndex, diagnostic) {
  const handIndex = skeleton.bones.findIndex(bone => bone.name === side + 'Hand')
  const fail = reason => { diagnostic.reason = reason; return null }
  if (handIndex < 0) return fail('missing wrist')
  const hand = skeleton.bones[handIndex]
  const graph = handGraph(THREE, meshes, skeleton, handIndex)
  if (!graph) return fail('invalid hand surface')
  const branches = inferFingerBranches(graph.points, graph.neighbors, diagnostic)
  if (!branches) return null
  const lateral = new THREE.Vector3().fromArray(branches[4].centers[0])
    .sub(new THREE.Vector3().fromArray(branches[1].centers[0])).normalize()
  const along = new THREE.Vector3()
  for (const branch of branches.slice(1)) {
    along.add(new THREE.Vector3().fromArray(branch.centers[3]).sub(new THREE.Vector3().fromArray(branch.centers[0])))
  }
  along.normalize()
  // The same index-to-pinky / distal frame has opposite palm-facing
  // normals on left and right hands. Build each digit hinge from this plane.
  const planeNormal = lateral.clone().cross(along).normalize()
  if (lateral.lengthSq() < .5 || planeNormal.lengthSq() < .5) return fail('invalid palm axis')
  const palmNormal = planeNormal.clone().multiplyScalar(side === 'Left' ? 1 : -1)
  const bones = [], inverses = [], assignments = new Map(), contactBranches = []
  const tipIds = {}, bandIds = {}
  for (const branch of branches) {
    const axes = []
    let parent = hand
    let parentLocal = new THREE.Matrix4()
    const indices = []
    for (let j = 0; j < 3; j++) {
      const origin = new THREE.Vector3().fromArray(branch.centers[j])
      const y = new THREE.Vector3().fromArray(branch.centers[j + 1]).sub(origin).normalize()
      const x = y.clone().cross(planeNormal).normalize()
      if (x.lengthSq() < .5 || y.lengthSq() < .5) return fail('invalid digit axis')
      const z = x.clone().cross(y).normalize()
      axes.push([x.toArray(), y.toArray(), z.toArray()])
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
    contactBranches.push({ ...branch, axes })
    tipIds[branch.name] = new Set(branch.vertices.filter(vertex => vertex.t >= .91).map(vertex => vertex.id))
    bandIds[branch.name] = [[.19, .32], [.46, .59], [.73, .86]].map(([lo, hi]) =>
      new Set(branch.vertices.filter(vertex => vertex.t >= lo && vertex.t <= hi).map(vertex => vertex.id)))
  }
  diagnostic.joints = bones.length
  const contact = buildContactGeometry(contactBranches, graph.points, palmNormal.toArray(), along.toArray(), lateral.toArray())
  return { hand, handIndex, bones, inverses, assignments, refs: graph.refs, startIndex: nextIndex, palmNormal, contact, side, tipIds, bandIds }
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
  const diagnostics = {}
  let nextIndex = skeleton.bones.length
  for (const side of SIDES) {
    if (hasFullHand(skeleton.bones, side)) { available.push(side); continue }
    // A partial authored finger rig must not be overwritten.
    if (skeleton.bones.some(bone => bone.name.startsWith(side) && /thumb|index|middle|ring|pinky/i.test(bone.name))) {
      unsupported.push(side)
      continue
    }
    const diagnostic = diagnostics[side] = {}
    const plan = planHand(THREE, meshes, skeleton, side, nextIndex, diagnostic)
    if (!plan) { unsupported.push(side); continue }
    plans.push(plan)
    nextIndex += plan.bones.length
    available.push(side)
  }
  if (!plans.length) return { available, unsupported, diagnostics }

  // Prepare every replacement attribute before mutating the live rig.
  if (nextIndex > 65535) return { available: [], unsupported: SIDES.slice(), diagnostics: { reason: 'skin index overflow' } }
  const replacements = []
  const expected = new Set(plans.flatMap(plan => plan.bones.map((_, i) => plan.startIndex + i)))
  const weighted = new Set()
  root.updateWorldMatrix(true, false)
  root.updateMatrixWorld(true)
  for (const mesh of meshes) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes
    const samples = []
    const refs = plans.map(plan => ({ plan, ref: plan.refs.find(entry => entry.mesh === mesh) }))
    const indices = new Uint16Array(skinIndex.count * 4)
    const weights = new Float32Array(skinWeight.count * 4)
    for (let i = 0; i < skinIndex.count; i++) {
      const ids = tuple(skinIndex, i), ws = tuple(skinWeight, i)
      let affected = false
      for (const { plan, ref } of refs) {
        const assignment = plan.assignments.get(ref.map[i])
        if (assignment) {
          affected = true
          redistributeHandInfluence(ids, ws, plan.handIndex, assignment.indices, assignment.t)
        }
      }
      ids.forEach((id, j) => { if (ws[j] > 0 && expected.has(id)) weighted.add(id) })
      // Sample each affected mesh across its original vertex order to check
      // that the current rendered surface stays unchanged at zero rotation.
      if (affected && (samples.length < 32 || i % 97 === 0)) {
        const vertex = new THREE.Vector3().fromBufferAttribute(position, i)
        samples.push({ i, vertex: mesh.applyBoneTransform(i, vertex), tolerance: Math.max(1e-5, vertex.length() * 1e-5) })
      }
      indices.set(ids, i * 4)
      weights.set(ws, i * 4)
    }
    const geometry = mesh.geometry.clone()
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    replacements.push({ mesh, geometry, original: mesh.geometry, samples })
  }
  const reject = reason => {
    replacements.forEach(entry => entry.geometry.dispose())
    return { available: available.filter(side => hasFullHand(skeleton.bones, side)), unsupported: SIDES.filter(side => !hasFullHand(skeleton.bones, side)), diagnostics: { ...diagnostics, reason } }
  }
  if (weighted.size !== expected.size) return reject('unweighted finger joint')
  const extended = new THREE.Skeleton(
    skeleton.bones.concat(plans.flatMap(plan => plan.bones.map(entry => entry.bone))),
    skeleton.boneInverses.concat(plans.flatMap(plan => plan.inverses))
  )
  try {
    for (const plan of plans) for (const { bone, parent } of plan.bones) parent.add(bone)
    root.updateWorldMatrix(true, false)
    root.updateMatrixWorld(true)
    for (const { mesh, geometry } of replacements) {
      mesh.geometry = geometry
      mesh.bind(extended, mesh.bindMatrix)
    }
    root.updateWorldMatrix(true, false)
    root.updateMatrixWorld(true)
    for (const { mesh, samples } of replacements) {
      const p = mesh.geometry.attributes.position
      for (const sample of samples) {
        const actual = mesh.applyBoneTransform(sample.i, new THREE.Vector3().fromBufferAttribute(p, sample.i))
        if (!Number.isFinite(actual.lengthSq()) || actual.distanceTo(sample.vertex) > sample.tolerance) throw new Error('neutral surface changed')
      }
    }
  } catch (error) {
    for (const { mesh, original } of replacements) {
      mesh.geometry = original
      mesh.bind(skeleton, mesh.bindMatrix)
    }
    for (const plan of plans) for (const { bone } of plan.bones) bone.removeFromParent()
    extended.dispose()
    root.updateWorldMatrix(true, false)
    root.updateMatrixWorld(true)
    return reject(error.message)
  }
  const retained = new Set()
  root.traverse(node => { if (node.geometry) retained.add(node.geometry) })
  for (const original of new Set(replacements.map(entry => entry.original))) {
    if (!retained.has(original)) original.dispose()
  }
  skeleton.dispose()
  for (const plan of plans) {
    plan.hand.userData.previewPalmNormal = plan.palmNormal.toArray()
    plan.hand.userData.previewFistGeometry = plan.contact
    // Preserve a small deterministic sample of actual distal surface vertices,
    // not just the mathematical endpoint of the generated skeleton.
    for (const { mesh, map } of plan.refs) {
      const sample = ids => {
        const indices = [], seen = new Set()
        for (let i = 0; i < map.length; i++) {
          if (!ids.has(map[i]) || seen.has(map[i])) continue
          indices.push(i)
          seen.add(map[i])
        }
        const stride = Math.max(1, Math.ceil(indices.length / 32))
        return indices.filter((_, i) => i % stride === 0)
      }
      const samples = Object.fromEntries(Object.entries(plan.tipIds).map(([digit, ids]) => [digit, sample(ids)]))
      const bands = Object.fromEntries(Object.entries(plan.bandIds).map(([digit, sets]) => [digit, sets.map(sample)]))
      mesh.userData.previewFingerTips = { ...mesh.userData.previewFingerTips, [plan.side]: samples }
      mesh.userData.previewFingerBands = { ...mesh.userData.previewFingerBands, [plan.side]: bands }
    }
  }
  return { available, unsupported, diagnostics }
}
