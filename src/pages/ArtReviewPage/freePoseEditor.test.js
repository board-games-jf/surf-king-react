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
