import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import * as THREE from 'three'
import { sampleRiderMotion, sampleRemount } from './surferMotion'
import { inspectRiggedAsset, reviewStanceFrame, reviewKneeTarget, reviewSurfDirections, reviewStandingArmDirections, reviewVictoryArmDirections, createAthleteSurferArt } from './athleteSurferArt'

describe('isolated external GLB art review', () => {
  test('reports real skinning, distinct joints, triangles and actual clip names', () => {
    const scene = new THREE.Group()
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 1, 0
    ], 3))
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    ], 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([
      1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0
    ], 4))
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial())
    const bone = new THREE.Bone()
    bone.name = 'Hips'
    mesh.add(bone)
    mesh.bind(new THREE.Skeleton([bone]))
    scene.add(mesh)
    expect(inspectRiggedAsset({ scene, animations: [new THREE.AnimationClip('Walk', 1, [])] })).toEqual({
      skinnedMeshes: 1, bones: 1, triangles: 1, animations: ['Walk'], rigged: true
    })
    geometry.dispose()
    mesh.material.dispose()
  })

  test('does not mistake an unrigged mesh for an articulated model', () => {
    const scene = new THREE.Group()
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()))
    const result = inspectRiggedAsset({ scene })
    expect(result.rigged).toBe(false)
    expect(result.bones).toBe(0)
    expect(result.animations).toEqual([])
    scene.traverse(node => {
      node.geometry?.dispose()
      node.material?.dispose()
    })
  })
})


describe('anatomical surf pose geometry', () => {
  test.each([0, Math.PI / 2, Math.PI])('uses the same forward knee direction after yaw %s', yaw => {
    const up = new THREE.Vector3(0, 1, 0)
    const left = new THREE.Vector3(.2, 1, 0).applyAxisAngle(up, yaw)
    const right = new THREE.Vector3(-.2, 1, 0).applyAxisAngle(up, yaw)
    const toe = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, yaw)
    const frame = reviewStanceFrame(THREE, left, right, [toe])
    expect(frame.forward.dot(toe)).toBeCloseTo(1)
    expect(frame.lateral.dot(left.clone().sub(right))).toBeGreaterThan(0)
    const ankle = left.clone().addScaledVector(up, -.75).addScaledVector(frame.lateral, .2)
    const knee = reviewKneeTarget(left, ankle, .5, .5, frame.forward)
    expect(knee.clone().sub(left).dot(toe)).toBeGreaterThan(0)
    expect(knee.distanceTo(left)).toBeCloseTo(.5)
    expect(knee.distanceTo(ankle)).toBeCloseTo(.5)
  })

  test('honors toe direction and rejects unreachable ankle targets', () => {
    const left = new THREE.Vector3(.2, 1, 0)
    const right = new THREE.Vector3(-.2, 1, 0)
    const toe = new THREE.Vector3(0, 0, -1)
    const frame = reviewStanceFrame(THREE, left, right, [toe])
    expect(frame.forward.dot(toe)).toBeCloseTo(1)
    expect(reviewKneeTarget(left, new THREE.Vector3(.2, -1, 0), .5, .5, frame.forward)).toBeNull()
  })
})

describe('refined surf stance directions', () => {
  test.each([0, Math.PI / 2, Math.PI, Math.PI * 1.5])('keeps anatomical sides at yaw %s', yaw => {
    const up = new THREE.Vector3(0, 1, 0)
    const lateral = new THREE.Vector3(1, 0, 0).applyAxisAngle(up, yaw)
    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, yaw)
    const lead = reviewSurfDirections({ lateral, forward, up }, true)
    const rear = reviewSurfDirections({ lateral, forward, up }, false)
    expect(lead.toe.dot(lateral)).toBeGreaterThan(.4)
    expect(Math.abs(rear.toe.dot(lateral))).toBeLessThan(.15)
    for (const [directions, sign] of [[lead, 1], [rear, -1]]) {
      expect(directions.toe.dot(up)).toBeCloseTo(0)
      expect(directions.toe.dot(forward)).toBeGreaterThan(0)
      expect(directions.upperArm.dot(lateral) * sign).toBeGreaterThan(0)
      expect(directions.forearm.dot(lateral) * sign).toBeGreaterThan(0)
      expect(directions.upperArm.dot(directions.forearm)).toBeLessThan(.8)
    }
    expect(lead.upperArm.dot(lead.forearm)).not.toBeCloseTo(rear.upperArm.dot(rear.forearm))
  })
})

test('bundled athlete is the exact owner-supplied rigged GLB', () => {
  const data = fs.readFileSync(path.join(process.cwd(), 'public/assets/surfers/female-athlete-rigged-review.glb'))
  expect(data.subarray(0, 4).toString('ascii')).toBe('glTF')
  expect(data.readUInt32LE(4)).toBe(2)
  expect(data.readUInt32LE(8)).toBe(data.length)
  expect(crypto.createHash('sha256').update(data).digest('hex')).toBe('c40e86e7e3566990b46472e231b21eb5e10581a1491fc453b49f062c45c332f6')
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'))
  const joints = gltf.skins[0].joints.map(index => gltf.nodes[index].name)
  expect(joints).toEqual(expect.arrayContaining(['Hips','LeftUpLeg','RightUpLeg','LeftFoot','RightFoot','LeftArm','RightArm','LeftHand','RightHand']))
  expect(joints).toHaveLength(24)
  expect(gltf.buffers.every(buffer => !buffer.uri)).toBe(true)
  expect(gltf.animations.map(clip => clip.name)).toEqual(expect.arrayContaining(['walk','run']))
})


function makeAthleteRig() {
  const root = new THREE.Group()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.2, .04, 0, .2, .04, 0, 0, 1.8, 0], 3))
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4))
  const material = new THREE.MeshStandardMaterial({ color: '#ff795e' })
  const mesh = new THREE.SkinnedMesh(geometry, material)
  const bones = []
  const joint = (parent, name, x, y, z) => {
    const bone = new THREE.Bone()
    bone.name = name
    bone.position.set(x, y, z)
    parent.add(bone)
    bones.push(bone)
    return bone
  }
  const hips = joint(mesh, 'Hips', 0, 1.02, 0)
  const spine = joint(hips, 'Spine', 0, .35, 0)
  joint(spine, 'Head', 0, .35, 0)
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const thigh = joint(hips, side + 'UpLeg', sign * .15, 0, 0)
    const knee = joint(thigh, side + 'Leg', 0, -.48, 0)
    const foot = joint(knee, side + 'Foot', 0, -.48, 0)
    joint(foot, side + 'Toe', 0, 0, .14)
    const arm = joint(spine, side + 'Arm', sign * .24, .15, 0)
    const elbow = joint(arm, side + 'ForeArm', sign * .30, 0, 0)
    joint(elbow, side + 'Hand', sign * .28, 0, 0)
  }
  root.add(mesh)
  root.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(bones))
  return { root, mesh, material, geometry }
}

describe('shared athlete poses and cosmetics', () => {
  test('preserves standing while the relaxed right arm waves', () => {
    const frame = { lateral: new THREE.Vector3(1, 0, 0), forward: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) }
    const relaxed = reviewStandingArmDirections(frame, true, true)
    const standing = reviewStandingArmDirections(frame, true, false)
    // Standing must preserve the former relaxed pose exactly.
    expect(standing.upperArm.distanceTo(new THREE.Vector3(.22, -1, .10).normalize())).toBeLessThan(1e-8)
    expect(standing.forearm.distanceTo(new THREE.Vector3(.08, -1, .30).normalize())).toBeLessThan(1e-8)
    expect(relaxed.forearm.dot(frame.up)).toBeLessThan(-.9)
    const rightArm = reviewStandingArmDirections(frame, false, true)
    expect(rightArm.forearm.dot(frame.up)).toBeGreaterThan(.9)
    expect(rightArm.upperArm.dot(frame.lateral)).toBeLessThan(0)
    expect(reviewStandingArmDirections(frame, false, false).upperArm.dot(frame.lateral)).toBeLessThan(0)
  })

  test('switches actual joint poses and board geometry while preserving the textured character', () => {
    const { root, mesh, material, geometry } = makeAthleteRig()
    const arm = root.getObjectByName('LeftArm')
    const art = createAthleteSurferArt(root, { initialPose: 'standing' })
    const standing = arm.quaternion.clone()
    const hips = root.getObjectByName('Hips')
    const standingHips = hips.position.clone()
    const feet = ['LeftFoot', 'RightFoot'].map(name => root.getObjectByName(name))
    const ankleOffsets = feet.map(foot => foot.getWorldPosition(new THREE.Vector3()).sub(root.position))
    const ankleRotations = feet.map(foot => foot.getWorldQuaternion(new THREE.Quaternion()))
    art.setPose('relaxed')
    expect(arm.quaternion.equals(standing)).toBe(false)
    expect(hips.position.x).toBeGreaterThan(standingHips.x)
    expect(hips.position.y).toBeLessThan(standingHips.y)
    feet.forEach((foot, i) => {
      expect(foot.getWorldPosition(new THREE.Vector3()).sub(root.position).distanceTo(ankleOffsets[i])).toBeLessThan(1e-5)
      expect(foot.getWorldQuaternion(new THREE.Quaternion()).angleTo(ankleRotations[i])).toBeLessThan(1e-5)
    })
    const right = root.getObjectByName('RightForeArm')
    const left = root.getObjectByName('LeftForeArm')
    const neutral = right.quaternion.clone()
    const leftNeutral = left.quaternion.clone()
    art.animate(Math.PI / 11)
    expect(right.quaternion.angleTo(neutral)).toBeGreaterThan(.1)
    expect(left.quaternion.angleTo(leftNeutral)).toBeLessThan(1e-5)
    art.animate(Math.PI / 11, true)
    expect(right.quaternion.angleTo(neutral)).toBeLessThan(1e-5)
    art.setPose('surf')
    const surfRight = right.quaternion.clone()
    art.animate(Math.PI / 11)
    expect(right.quaternion.angleTo(surfRight)).toBeLessThan(1e-5)
    expect(arm.quaternion.equals(standing)).toBe(false)
    expect(art.surfboard.visible).toBe(true)
    const previous = art.surfboard
    const previousPosition = previous.position.clone()
    const oldHull = previous.getObjectByName('premium-board-hull')
    const disposeOld = jest.spyOn(oldHull.geometry, 'dispose')
    art.setBoardStyle('longboard', '#ef8290')
    expect(art.surfboard).not.toBe(previous)
    expect(art.surfboard.position.equals(previousPosition)).toBe(true)
    expect(art.surfboard.getObjectByName('premium-board-hull').material.color.equals(new THREE.Color('#ef8290'))).toBe(true)
    expect(disposeOld).toHaveBeenCalledTimes(1)
    expect(mesh.material).toBe(material)
    expect(mesh.geometry).toBe(geometry)
    art.setPose('standing')
    expect(arm.quaternion.angleTo(standing)).toBeLessThan(.001)
    expect(hips.position.equals(standingHips)).toBe(true)
    art.dispose()
    mesh.skeleton.dispose()
    material.dispose()
    geometry.dispose()
  })
})

test('prepared male GLB matches the reviewed rigged asset exactly', () => {
  const data = fs.readFileSync(path.join(process.cwd(), 'public/assets/surfers/man-base-character-rigged.glb'))
  expect(data.length).toBe(11354468)
  expect(crypto.createHash('sha256').update(data).digest('hex')).toBe('3038f56e1225d0ef9692189ed19ff688f1424e669281148a4cc6995fed568496')
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'))
  const joints = gltf.skins.flatMap(skin => skin.joints.map(i => gltf.nodes[i].name))
  expect(joints).toEqual(expect.arrayContaining(['Hips', 'LeftArm', 'RightArm', 'RightForeArm', 'RightHand', 'LeftFoot', 'RightFoot']))
  expect(new Set(joints).size).toBe(24)
})

test('staged fall and carving animate joints while keeping the rider anchor stationary', () => {
  const { root, mesh, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root)
  const pivot = art.display.getObjectByName('athlete-rider-motion')
  const hips = root.getObjectByName('Hips')
  const left = root.getObjectByName('LeftArm')
  const rest = hips.position.clone()
  const armRest = left.quaternion.clone()
  const boardPosition = art.surfboard.position.clone()
  const feet = ['LeftFoot', 'RightFoot'].map(name => root.getObjectByName(name))
  const ankleTargets = feet.map(foot => foot.getWorldPosition(new THREE.Vector3()))
  art.setBoardMotion({ fall: 0, boardRoll: 0, travelBank: .8 })
  expect(hips.position.distanceTo(rest)).toBeGreaterThan(.005)
  expect(left.quaternion.angleTo(armRest)).toBeGreaterThan(.03)
  art.setBoardMotion({ fall: .24, boardRoll: .09, travelBank: 0 })
  const reaction = left.quaternion.clone()
  art.setBoardMotion(sampleRiderMotion(.58, 1, 0, true))
  expect(hips.position.y).toBeLessThan(rest.y)
  expect(left.quaternion.angleTo(reaction)).toBeGreaterThan(.1)
  expect(pivot.position.length()).toBe(0)
  expect(pivot.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
  expect(art.surfboard.position.equals(boardPosition)).toBe(true)
  expect(art.surfboard.visible).toBe(true)
  feet.forEach((foot, i) => {
    expect(foot.getWorldPosition(new THREE.Vector3()).distanceTo(ankleTargets[i])).toBeLessThan(1e-5)
  })
  art.setBoardMotion({ fall: 0, boardRoll: 0, travelBank: 0 })
  expect(hips.position.distanceTo(rest)).toBeLessThan(1e-6)
  expect(left.quaternion.angleTo(armRest)).toBeLessThan(1e-5)
  art.dispose()
  mesh.skeleton.dispose()
  material.dispose()
  geometry.dispose()
})

test.each(['shortboard', 'fish', 'longboard'])('fallen %s athlete and board cross the waterline and recover', boardType => {
  const { root, mesh, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root, { scale: .60, boardType })
  const pivot = art.display.getObjectByName('athlete-rider-motion')
  const startPosition = art.surfboard.position.clone()
  const startRotation = art.surfboard.quaternion.clone()
  const waterOffset = -.145
  art.setBoardMotion({ ...sampleRiderMotion(1, 1, 0, true), waterOffset })
  art.display.updateMatrixWorld(true)
  const head = root.getObjectByName('Head').getWorldPosition(new THREE.Vector3())
  const hip = root.getObjectByName('Hips').getWorldPosition(new THREE.Vector3())
  const boardBounds = new THREE.Box3().setFromObject(art.surfboard, true)
  const boardAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(art.surfboard.quaternion)
  expect(head.y).toBeGreaterThan(waterOffset)
  expect(hip.y).toBeLessThan(waterOffset)
  expect(boardBounds.min.y).toBeLessThan(waterOffset - .15)
  expect(boardBounds.max.y).toBeGreaterThan(waterOffset + .15)
  expect(boardAxis.y).toBeGreaterThan(.9)
  expect(Math.hypot(pivot.position.x, pivot.position.z)).toBeCloseTo(.40)
  expect(art.surfboard.position.distanceTo(startPosition)).toBeGreaterThan(.5)
  expect(art.surfboard.visible).toBe(true)
  art.setBoardMotion({ ...sampleRiderMotion(0, 1, 0, true), waterOffset })
  expect(pivot.position.length()).toBeLessThan(1e-8)
  expect(art.surfboard.position.distanceTo(startPosition)).toBeLessThan(1e-8)
  expect(art.surfboard.quaternion.angleTo(startRotation)).toBeLessThan(1e-6)
  art.dispose()
  mesh.skeleton.dispose()
  material.dispose()
  geometry.dispose()
})

test.each(['shortboard', 'fish', 'longboard'])('independent %s remount reaches for the real deck and restores the riding pose', boardType => {
  const { root, mesh, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root, { scale: .60, boardType })
  const pivot = art.display.getObjectByName('athlete-rider-motion')
  const hips = root.getObjectByName('Hips')
  const rest = hips.position.clone()
  const boardPosition = art.surfboard.position.clone()
  const boardRotation = art.surfboard.quaternion.clone()
  const waterOffset = -.145
  const apply = sample => {
    art.setBoardMotion({ ...sample, waterOffset })
    art.display.updateMatrixWorld(true)
  }
  apply(sampleRiderMotion(1, 1, 0))
  const floatingPosition = pivot.position.clone()
  apply(sampleRemount(0))
  expect(pivot.position.distanceTo(floatingPosition)).toBeLessThan(1e-6)
  const sample = sampleRemount(.53)
  const handDistance = () => ['Left', 'Right'].reduce((sum, side, i) => {
    const target = art.surfboard.localToWorld(new THREE.Vector3(i === 0 ? .24 : -.24, .17, -.15))
    return sum + root.getObjectByName(side + 'Hand').getWorldPosition(new THREE.Vector3()).distanceTo(target)
  }, 0)
  apply({ ...sample, handContact: 0 })
  const before = handDistance()
  apply(sample)
  expect(handDistance()).toBeLessThan(before)
  expect(pivot.position.y).toBeGreaterThan(floatingPosition.y)
  const press = root.getObjectByName('LeftArm').quaternion.clone()
  apply(sampleRiderMotion(1 - .53, 1, 0, true))
  expect(root.getObjectByName('LeftArm').quaternion.angleTo(press)).toBeGreaterThan(.05)
  apply(sampleRemount(1))
  expect(pivot.position.length()).toBeLessThan(1e-8)
  expect(hips.position.distanceTo(rest)).toBeLessThan(1e-6)
  expect(art.surfboard.position.distanceTo(boardPosition)).toBeLessThan(1e-8)
  expect(art.surfboard.quaternion.angleTo(boardRotation)).toBeLessThan(1e-6)
  art.dispose()
  mesh.skeleton.dispose()
  material.dispose()
  geometry.dispose()
})

test.each([0, Math.PI / 2, Math.PI])('remount faces the board rather than the camera at actor yaw %s', heading => {
  const { root, mesh, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root, { scale: .60 })
  const actor = new THREE.Group()
  actor.rotation.y = heading
  actor.add(art.display)
  const pivot = art.display.getObjectByName('athlete-rider-motion')
  const originalBoard = art.surfboard.quaternion.clone()
  const apply = sample => {
    art.setBoardMotion({ ...sample, waterOffset: -.145 })
    actor.updateMatrixWorld(true)
  }
  apply(sampleRiderMotion(1, 1, 0, true))
  expect(pivot.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
  apply(sampleRemount(.32))
  const left = root.getObjectByName('LeftArm').getWorldPosition(new THREE.Vector3())
  const right = root.getObjectByName('RightArm').getWorldPosition(new THREE.Vector3())
  const chest = left.sub(right).setY(0).cross(new THREE.Vector3(0, 1, 0)).normalize()
  const towardBoard = art.surfboard.getWorldPosition(new THREE.Vector3())
    .sub(pivot.getWorldPosition(new THREE.Vector3())).setY(0).normalize()
  expect(chest.dot(towardBoard)).toBeGreaterThan(.9)
  expect(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(art.surfboard.quaternion).y)).toBeLessThan(.1)
  apply(sampleRemount(1))
  expect(pivot.position.length()).toBeLessThan(1e-8)
  expect(pivot.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
  expect(art.surfboard.quaternion.angleTo(originalBoard)).toBeLessThan(1e-6)
  art.dispose()
  mesh.skeleton.dispose()
  material.dispose()
  geometry.dispose()
})

test('island pose raises the board and restores the surfing pose on departure', () => {
  const { root, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root, { scale: .6 })
  art.setBoardMotion({ fall: 0, travelBank: 0 })
  const ridingBoard = art.surfboard.quaternion.clone()
  art.setIslandMotion(1)
  expect(art.surfboard.quaternion.angleTo(ridingBoard)).toBeGreaterThan(.8)
  const islandBoard = art.surfboard.position.clone()
  art.setBoardMotion({ fall: 0, travelBank: 0 })
  art.setIslandMotion(1)
  expect(art.surfboard.position.distanceTo(islandBoard)).toBeLessThan(1e-6)
  art.setBoardMotion({ fall: 0, travelBank: 0 })
  art.setIslandMotion(0)
  expect(art.surfboard.quaternion.angleTo(ridingBoard)).toBeLessThan(1e-6)
  art.dispose()
  geometry.dispose()
  material.dispose()
})


test('a fallen island surfer sits lower with the board flat and returns to standing', () => {
  const { root, material, geometry } = makeAthleteRig()
  const art = createAthleteSurferArt(root, { scale: .6 })
  const apply = fall => {
    art.setBoardMotion({ fall: 0, travelBank: 0 })
    art.setIslandMotion(1, fall)
    art.display.updateMatrixWorld(true)
  }
  apply(0)
  const standingHead = art.head.getWorldPosition(new THREE.Vector3()).y
  const standingBoard = art.surfboard.quaternion.clone()
  apply(1)
  const seatedHead = art.head.getWorldPosition(new THREE.Vector3()).y
  const hips = art.display.worldToLocal(root.getObjectByName('Hips').getWorldPosition(new THREE.Vector3()))
  const boardDeckY = art.surfboard.position.y + .167 * 1.28
  expect(hips.y - boardDeckY).toBeGreaterThan(.12)
  expect(Math.hypot(hips.x - art.surfboard.position.x, hips.z - art.surfboard.position.z)).toBeLessThan(.01)
  expect(seatedHead).toBeLessThan(standingHead - .2)
  expect(art.surfboard.quaternion.angleTo(standingBoard)).toBeGreaterThan(.8)
  const boardY = art.surfboard.position.y
  expect(boardY).toBeGreaterThan(0)
  apply(1)
  expect(art.surfboard.position.y).toBeCloseTo(boardY)
  apply(0)
  expect(art.head.getWorldPosition(new THREE.Vector3()).y).toBeCloseTo(standingHead)
  expect(art.surfboard.quaternion.angleTo(standingBoard)).toBeLessThan(1e-6)
  art.dispose()
  geometry.dispose()
  material.dispose()
})

test.each([0, Math.PI / 2, Math.PI])('victory arm stays on the anatomical left at yaw %s', yaw => {
  const up = new THREE.Vector3(0, 1, 0)
  const lateral = new THREE.Vector3(1, 0, 0).applyAxisAngle(up, yaw)
  const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, yaw)
  const pose = reviewVictoryArmDirections({ lateral, forward, up })
  expect(pose.upperArm.dot(lateral)).toBeGreaterThan(.7)
  expect(pose.forearm.dot(up)).toBeGreaterThan(.8)
  expect(pose.forearm.dot(forward)).toBeGreaterThan(0)
})

test('victory keeps the free arm down and the celebrating arm up', () => {
  const frame={lateral:new THREE.Vector3(1,0,0),forward:new THREE.Vector3(0,0,1),up:new THREE.Vector3(0,1,0)}
  expect(reviewVictoryArmDirections(frame,false).upperArm.dot(frame.up)).toBeLessThan(-.7)
  expect(reviewVictoryArmDirections(frame,false).forearm.dot(frame.lateral)).toBeLessThan(0)
  expect(reviewVictoryArmDirections(frame,true).forearm.dot(frame.up)).toBeGreaterThan(.8)
})

test.each(['shortboard','fish','longboard'])('victory plants the same selected %s hull and stripe in sand', boardType => {
  const {root,material,geometry}=makeAthleteRig()
  const art=createAthleteSurferArt(root,{scale:.6,boardType,color:'#ffbb41',victoryPreview:true})
  const board=art.surfboard
  const hull=board.getObjectByName('premium-board-hull')
  const stripe=board.getObjectByName('premium-deck-stripe')
  const apply=(hero,gesture)=>{art.setBoardMotion({fall:0,travelBank:0});art.setVictoryMotion({hero,gesture,sway:0});art.display.updateMatrixWorld(true)}
  apply(false,0)
  const rideScale=board.scale.x
  apply(true,0)
  const position=board.position.clone()
  const rotation=board.quaternion.clone()
  expect(board.visible).toBe(true)
  const points = art.getVictoryFramePoints()
  expect(points).toHaveLength(16)
  expect(points.every(point => point.toArray().every(Number.isFinite))).toBe(true)
  const boardBounds = new THREE.Box3().setFromObject(board)
  expect(points[0].distanceTo(boardBounds.min)).toBeLessThan(1e-6)
  expect(points[7].distanceTo(boardBounds.max)).toBeLessThan(1e-6)
  const longAxis=new THREE.Vector3(1,0,0).applyQuaternion(rotation)
  const deckNormal=new THREE.Vector3(0,1,0).applyQuaternion(rotation)
  expect(longAxis.y).toBeGreaterThan(.97)
  expect(deckNormal.dot(new THREE.Vector3(0,0,1))).toBeGreaterThan(.9)
  expect(board.scale.x).toBeCloseTo(rideScale)
  const vertices=hull.geometry.attributes.position
  let lowest=Infinity
  for(let i=0;i<vertices.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(vertices,i).multiply(board.scale).applyQuaternion(rotation).add(position)
    lowest=Math.min(lowest,v.y)
  }
  expect(lowest).toBeLessThan(.12)
  expect(lowest).toBeGreaterThan(.02)
  apply(true,1)
  expect(board.position.distanceTo(position)).toBeLessThan(1e-6)
  expect(board.quaternion.angleTo(rotation)).toBeLessThan(1e-6)
  expect(art.surfboard).toBe(board)
  expect(board.getObjectByName('premium-board-hull')).toBe(hull)
  expect(board.getObjectByName('premium-deck-stripe')).toBe(stripe)
  expect(hull.material.color.getHexString()).toBe('ffbb41')
  apply(false,0)
  expect(board.scale.x).toBeCloseTo(rideScale)
  apply(true,0)
  expect(board.position.distanceTo(position)).toBeLessThan(1e-6)
  art.dispose();geometry.dispose();material.dispose()
})
