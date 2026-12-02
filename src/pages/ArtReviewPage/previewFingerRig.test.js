import * as THREE from 'three'
import { inferFingerBranches, fingerBlend, redistributeHandInfluence } from './fingerGeometry'
import { extendPreviewFingerRig } from './previewFingerRig'
import { createFreePoseEditor } from './freePoseEditor'
import { digitPositions } from './contactFist'

// Deliberately synthetic connected graph with a palm and five distal branches.
// This tests geometry/skin invariants, not the appearance of the supplied GLBs.
function handFixture(count = 5, mirror = 1, scale = 1, pinkyLength = 5) {
  const points = [], neighbors = [], edges = []
  const add = p => {
    points.push(p.map((x, i) => x * scale * (i === 1 ? mirror : 1)))
    neighbors.push([])
    return points.length - 1
  }
  const edge = (a, b) => {
    neighbors[a].push(b); neighbors[b].push(a); edges.push([a, b])
  }
  const grid = []
  for (let x = 0; x <= 32; x++) {
    const row = []
    for (let y = 0; y <= 24; y++) {
      const i = add([x * .25, (y - 12) * .25, 0])
      row.push(i)
      if (x) edge(i, grid[x - 1][y])
      if (y) edge(i, row[y - 1])
    }
    grid.push(row)
  }
  const specs = [
    { x: 15, y: 0, dir: [.3, -.95], len: 5 },
    { x: 32, y: 3, dir: [1, 0], len: 6 },
    { x: 32, y: 9, dir: [1, 0], len: 7 },
    { x: 32, y: 15, dir: [1, 0], len: 6.5 },
    { x: 32, y: 21, dir: [1, 0], len: pinkyLength }
  ]
  for (const s of specs.slice(0, count)) {
    let last = grid[s.x][s.y]
    const base = [s.x * .25, (s.y - 12) * .25, 0]
    for (let j = 1; j <= 24; j++) {
      const p = [base[0] + s.dir[0] * s.len * j / 24, base[1] + s.dir[1] * s.len * j / 24, 0]
      const mid = add(p)
      edge(last, mid)
      for (const z of [-.12, .12]) edge(mid, add([p[0], p[1], z]))
      last = mid
    }
  }
  return { points, neighbors, edges }
}

describe('finger topology and weights', () => {
  test('finds five independent branches for both mirrored orientations and scales', () => {
    for (const mirror of [-1, 1]) for (const scale of [.01, 1, 10]) {
      const { points, neighbors } = handFixture(5, mirror, scale)
      const branches = inferFingerBranches(points, neighbors)
      expect(branches.map(b => b.name)).toEqual(['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'])
      const ids = branches.flatMap(b => b.vertices.map(v => v.id))
      expect(new Set(ids).size).toBe(ids.length)
      for (const b of branches) expect(b.centers).toHaveLength(4)
    }
  })

  test('accepts a separated short pinky but still rejects a truncated branch', () => {
    for (const mirror of [-1, 1]) {
      const short = handFixture(5, mirror, 1, 2.2)
      const diagnostics = {}
      const branches = inferFingerBranches(short.points, short.neighbors, diagnostics)
      expect(diagnostics.proportions.orderedLengths[3]).toBeLessThan(.5)
      expect(branches?.map(b => b.name)).toEqual(['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'])
      const truncated = handFixture(5, mirror, 1, 1.9)
      expect(inferFingerBranches(truncated.points, truncated.neighbors)).toBeNull()
    }
  })

  test('rejects fused or missing digits rather than assigning a palm corner', () => {
    for (const count of [0, 1, 2, 3, 4]) {
      const { points, neighbors } = handFixture(count)
      expect(inferFingerBranches(points, neighbors)).toBeNull()
    }
  })

  test('preserves all other influences and the original total across blends', () => {
    for (let step = 0; step <= 100; step++) {
      const t = step / 100
      expect(fingerBlend(t).reduce((sum, [, w]) => sum + w, 0)).toBeCloseTo(1, 12)
      const ids = [5, 7, 0, 0], weights = [.8, .2, 0, 0]
      redistributeHandInfluence(ids, weights, 5, [24, 25, 26], t)
      expect(ids[1]).toBe(7)
      expect(weights[1]).toBe(.2)
      expect(weights.reduce((a, b) => a + b)).toBeCloseTo(1, 12)
      expect(ids.every(id => [0, 5, 7, 24, 25, 26].includes(id))).toBe(true)
      const fullIds = [5, 7, 8, 9], fullWeights = [.7, .1, .1, .1]
      redistributeHandInfluence(fullIds, fullWeights, 5, [24, 25, 26], t)
      expect(fullIds.slice(1)).toEqual([7, 8, 9])
      expect(fullWeights).toEqual([.7, .1, .1, .1])
    }
  })
})

function meshFixture(count = 5) {
  const root = new THREE.Group()
  const hips = new THREE.Bone(), left = new THREE.Bone(), right = new THREE.Bone()
  hips.name = 'Hips'; left.name = 'LeftHand'; right.name = 'RightHand'
  left.position.x = -.5; right.position.x = .5
  hips.add(left, right)
  const positions = [], ids = [], weights = [], triangles = []
  for (const [index, hand] of [left, right].entries()) {
    const { points, edges } = handFixture(count, index ? 1 : -1, .01)
    const offset = positions.length / 3
    points.forEach(p => {
      positions.push(p[0] + hand.position.x, p[1], p[2])
      ids.push(index + 1, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    })
    // Edges encoded as degenerate triangles only for a skinning unit fixture.
    edges.forEach(([a, b]) => triangles.push(offset + a, offset + b, offset + b))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  geometry.setIndex(triangles)
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial())
  mesh.add(hips); root.add(mesh); root.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton([hips, left, right]))
  left.rotation.z = .4
  right.rotation.y = -.3
  root.position.y = .2
  root.updateMatrixWorld(true)
  return { root, mesh, left, right }
}

function deformed(mesh, i) {
  return mesh.applyBoneTransform(i, new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i))
}

describe('weighted finger preview with Three.js skinning', () => {
  test('preserves the already posed surface and changes only the selected digit', () => {
    const { root, mesh } = meshFixture()
    const count = mesh.geometry.attributes.position.count
    const before = Array.from({ length: count }, (_, i) => deformed(mesh, i))
    const originalBones = mesh.skeleton.bones.slice()
    const result = extendPreviewFingerRig(THREE, root)
    expect(result.available).toEqual(['Left', 'Right'])
    expect(mesh.skeleton.bones).toHaveLength(33)
    expect(mesh.skeleton.bones.slice(0, 3)).toEqual(originalBones)
    before.forEach((p, i) => expect(deformed(mesh, i).distanceTo(p)).toBeLessThan(1e-5))
    const editor = createFreePoseEditor(THREE, root)
    const joint = editor.snapshot().joints.find(j => j.name === 'LeftHandIndex1')
    editor.select(joint.id)
    editor.setAxis(0, 60)
    const moving = before.reduce((n, p, i) => n + (deformed(mesh, i).distanceTo(p) > 1e-4 ? 1 : 0), 0)
    expect(moving).toBeGreaterThan(0)
    expect(moving).toBeLessThan(count / 2)
    for (let i = count / 2; i < count; i++) expect(deformed(mesh, i).distanceTo(before[i])).toBeLessThan(1e-5)
    editor.resetAll()
    before.forEach((p, i) => expect(deformed(mesh, i).distanceTo(p)).toBeLessThan(1e-5))
    expect(extendPreviewFingerRig(THREE, root).available).toEqual(['Left', 'Right'])
    expect(mesh.skeleton.bones).toHaveLength(33)
    editor.applyHandGesture('Left', 'shaka')
    const angles = name => editor.select(editor.snapshot().joints.find(j => j.name === name).id).angles
    const shaka = editor.gestureDiagnostics().Left
    expect(shaka.filter(digit => digit.mode === 'extended').map(digit => digit.digit)).toEqual(['Thumb', 'Pinky'])
    expect(shaka.every(digit => digit.surface?.samples > 0)).toBe(true)
    expect(shaka.filter(digit => digit.mode === 'extended').every(digit =>
      digit.segmentAlignment > .999 && digit.surface.bandSamples.every(count => count > 0))).toBe(true)
    expect(angles('RightHandIndex1')).toEqual([0, 0, 0])
    editor.applyHandGesture('Left', 'fist', -1)
    expect(angles('LeftHandIndex1')).toEqual([-65, 0, 0])
    editor.applyHandGesture('Left', 'open')
    expect(editor.gestureDiagnostics().Left.every(d => d.mode === 'extended' && d.segmentAlignment > .999)).toBe(true)
    editor.applyHandGesture('Left', 'relaxed')
    expect(editor.gestureDiagnostics().Left.every(d => d.mode === 'relaxed' && d.bend > 30)).toBe(true)
    editor.resetHand('Left')
    expect(angles('LeftHandIndex1')).toEqual([0, 0, 0])
  })

  test('contact fist uses derived geometry, matches actual joint positions and resets', () => {
    const { root, mesh, left, right } = meshFixture()
    expect(extendPreviewFingerRig(THREE, root).available).toEqual(['Left', 'Right'])
    const editor = createFreePoseEditor(THREE, root)
    editor.applyHandGesture('Both', 'fist')
    for (const wrist of [left, right]) {
      const geometry = wrist.userData.previewFistGeometry
      const diagnostics = editor.fistDiagnostics()[wrist === left ? 'Left' : 'Right']
      expect(geometry.digits).toHaveLength(5)
      expect(diagnostics).toHaveLength(5)
      expect(diagnostics.every(d => d.after <= d.before + .005001)).toBe(true)
      expect(diagnostics.slice(1).reduce((sum, d) => sum + d.after, 0))
        .toBeLessThan(diagnostics.slice(1).reduce((sum, d) => sum + d.before, 0))
      for (const digit of geometry.digits) {
        const bones = [1, 2, 3].map(j => mesh.skeleton.bones.find(b => b.name === wrist.name + digit.name + j))
        const angles = bones.map(b => editor.select(editor.snapshot().joints.find(j => j.name === b.name).id).angles)
        const positions = digitPositions(digit, angles)
        bones.forEach((bone, i) => {
          const actual = wrist.worldToLocal(bone.getWorldPosition(new THREE.Vector3()))
          expect(actual.distanceTo(new THREE.Vector3().fromArray(positions[i]))).toBeLessThan(1e-5)
        })
      }
    }
    editor.resetAll()
    expect(editor.snapshot().angles).toEqual([0, 0, 0])
  })

  test('leaves unsupported meshes and their skeleton untouched', () => {
    const { root, mesh } = meshFixture(4)
    const original = mesh.skeleton
    const geometry = mesh.geometry
    expect(extendPreviewFingerRig(THREE, root).available).toEqual([])
    expect(mesh.skeleton).toBe(original)
    expect(mesh.geometry).toBe(geometry)
  })
})
