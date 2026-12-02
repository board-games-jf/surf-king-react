import * as THREE from 'three'
import { createFreePoseEditor } from './freePoseEditor'

function fixture() {
  const root = new THREE.Group()
  const hips = new THREE.Bone()
  hips.name = 'Hips'
  hips.rotation.set(.2, -.3, .4)
  const hand = new THREE.Bone()
  hand.name = 'RightHand'
  hand.position.y = 1
  hips.add(hand)
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial())
  mesh.add(hips)
  mesh.bind(new THREE.Skeleton([hips, hand]))
  root.add(mesh)
  return { root, hips, hand, editor: createFreePoseEditor(THREE, root) }
}

describe('free athlete posing', () => {
  test('applies absolute local offsets to the actual joint and preserves independent rotations', () => {
    const { hips, hand, editor } = fixture()
    const neutral = hips.quaternion.clone()
    expect(editor.snapshot().joints.map(joint => joint.name)).toEqual(['Hips', 'RightHand'])
    editor.setAxis(0, 45)
    editor.setAxis(0, 45)
    const expected = neutral.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 4, 0, 0)))
    expect(hips.quaternion.angleTo(expected)).toBeLessThan(1e-6)
    editor.select(1)
    editor.setAxis(2, -90)
    expect(hand.quaternion.angleTo(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)))).toBeLessThan(1e-6)
    expect(hips.quaternion.angleTo(expected)).toBeLessThan(1e-6)
    expect(editor.select(0).angles).toEqual([45, 0, 0])
    expect(editor.selectedBone()).toBe(hips)
  })
  test('clamps input, ignores invalid axes, and restores individual or all entry rotations', () => {
    const { hips, hand, editor } = fixture()
    const neutral = hips.quaternion.clone()
    editor.setAxis(1, 900)
    expect(editor.setAxis(7, 10).angles).toEqual([0, 180, 0])
    expect(editor.select(100).selectedId).toBe(0)
    editor.select(1)
    editor.setAxis(2, 90)
    editor.resetJoint()
    expect(hand.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
    editor.select(0)
    expect(editor.snapshot().angles).toEqual([0, 180, 0])
    editor.resetAll()
    expect(hips.quaternion.angleTo(neutral)).toBeLessThan(1e-6)
    expect(editor.snapshot().angles).toEqual([0, 0, 0])
  })
  test('empty skeleton is safe and exposes no fictitious joints', () => {
    const editor = createFreePoseEditor(THREE, new THREE.Group())
    expect(editor.setAxis(0, 45)).toEqual({ joints: [], selectedId: null, angles: [0, 0, 0] })
    expect(editor.selectedBone()).toBeUndefined()
  })
})

function handFixture(missingRight = false) {
  const { root, hips, hand } = fixture()
  const mesh = root.children[0]
  const left = new THREE.Bone()
  left.name = 'LeftHand'
  hips.add(left)
  const bones = [hips, hand, left]
  for (const wrist of [hand, left]) {
    for (const digit of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      if (missingRight && wrist === hand && digit === 'Pinky') continue
      let parent = wrist
      for (let j = 1; j <= 3; j++) {
        const bone = new THREE.Bone()
        bone.name = wrist.name + digit + j
        parent.add(bone)
        bones.push(bone)
        parent = bone
      }
    }
  }
  mesh.bind(new THREE.Skeleton(bones))
  const editor = createFreePoseEditor(THREE, root)
  const select = name => editor.select(editor.snapshot().joints.find(joint => joint.name === name).id)
  return { editor, select }
}

describe('hand gesture library', () => {
  test('applies independent presets and bilateral flexion without touching wrist or body', () => {
    const { editor, select } = handFixture()
    select('Hips'); editor.setAxis(1, 30)
    select('RightHand'); editor.setAxis(2, 25)
    editor.applyHandGesture('Left', 'shaka')
    expect(select('LeftHandIndex1').angles).toEqual([65, 0, 0])
    expect(select('LeftHandPinky1').angles).toEqual([0, 0, -16])
    expect(select('RightHandIndex1').angles).toEqual([0, 0, 0])
    editor.applyHandGesture('Both', 'victory', { Left: 1, Right: -1 })
    expect(select('LeftHandRing2').angles).toEqual([85, 0, 0])
    expect(select('RightHandRing2').angles).toEqual([85, 0, 0])
    expect(select('LeftHandMiddle2').angles).toEqual([0, 0, 0])
    editor.applyHandGesture('Right', 'thumbsUp')
    expect(select('RightHandThumb1').angles).toEqual([0, 0, 12])
    expect(select('RightHandIndex1').angles).toEqual([-65, 0, 0])
    editor.applyHandGesture('Left', 'relaxed')
    expect(select('LeftHandIndex2').angles).toEqual([24, 0, 0])
    expect(select('RightHand').angles).toEqual([0, 0, 25])
    editor.resetHand('Left')
    expect(select('LeftHandIndex2').angles).toEqual([0, 0, 0])
    expect(select('RightHandIndex1').angles).toEqual([-65, 0, 0])
    expect(select('Hips').angles).toEqual([0, 30, 0])
    editor.resetHand('Both')
    expect(select('RightHand').angles).toEqual([0, 0, 0])
    expect(select('RightHandIndex1').angles).toEqual([0, 0, 0])
    expect(select('Hips').angles).toEqual([0, 30, 0])
  })
  test('does not partially apply a bilateral gesture when a digit chain is missing', () => {
    const { editor, select } = handFixture(true)
    editor.applyHandGesture('Both', 'fist')
    expect(select('LeftHandIndex1').angles).toEqual([0, 0, 0])
    editor.applyHandGesture('Left', 'fist')
    expect(select('LeftHandIndex1').angles).toEqual([65, 0, 0])
    editor.applyHandGesture('Right', 'fist')
    expect(select('RightHandIndex1').angles).toEqual([0, 0, 0])
  })
})
