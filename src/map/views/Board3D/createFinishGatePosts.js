import * as THREE from 'three'
import { FINISH_POST_OFFSETS } from '../../layout/finishGate'
import { sampleFinishPostMotion, FINISH_SPLASH_COUNT } from './finishPostMotion'

// One resource pool per scene. All meshes are allocated once, attached to
// existing cell groups and disposed by the scene's existing traversal.
export function createFinishGatePostFactory(sampleHeight) {
    const gold = new THREE.MeshStandardMaterial({ color: '#e1ae3b', metalness: .28, roughness: .4 })
    const shaftGeometry = new THREE.CylinderGeometry(.085, .105, .93, 16)
    const capGeometry = new THREE.SphereGeometry(.085, 16, 8)
    const baseGeometry = new THREE.CylinderGeometry(.15, .16, .055, 20)
    const foamGeometry = new THREE.RingGeometry(.72, 1, 24, 1, 0, Math.PI * 1.30)
    const reflectionGeometry = new THREE.CircleGeometry(1, 20)
    const sprayGeometry = new THREE.SphereGeometry(.035, 8, 6)
    const sprayMaterial = new THREE.MeshBasicMaterial({ color: '#e8fff5', transparent: true, opacity: .8, depthWrite: false })
    const waterMaterial = color => new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    })

    return function createFinishGatePosts(cell) {
        const group = new THREE.Group()
        group.name = 'finish-gate-' + cell.id
        group.visible = false
        const posts = FINISH_POST_OFFSETS.map(offset => {
            const x = cell.x + offset.x, z = cell.z + offset.z
            const root = new THREE.Group()
            root.position.set(x, 0, z)
            group.add(root)

            // Extend the pile below the ocean instead of floating above the hex.
            const base = new THREE.Mesh(baseGeometry, gold)
            base.position.y = -.19
            root.add(base)
            const pivot = new THREE.Group()
            pivot.position.y = -.17
            const shaft = new THREE.Mesh(shaftGeometry, gold)
            shaft.position.y = .465
            const cap = new THREE.Mesh(capGeometry, gold)
            cap.position.y = .93
            pivot.add(shaft, cap)
            root.add(pivot)

            const foam = [0, 1].map(() => {
                const mesh = new THREE.Mesh(foamGeometry, waterMaterial('#e6fff1'))
                mesh.rotation.x = -Math.PI / 2
                root.add(mesh)
                return mesh
            })
            const reflection = new THREE.Mesh(reflectionGeometry, waterMaterial('#f5cd73'))
            reflection.rotation.x = -Math.PI / 2
            reflection.position.z = .23
            root.add(reflection)
            const spray = Array.from({ length: FINISH_SPLASH_COUNT }, () => {
                const mesh = new THREE.Mesh(sprayGeometry, sprayMaterial)
                mesh.visible = false
                root.add(mesh)
                return mesh
            })
            return { x, z, pivot, foam, reflection, spray }
        })

        function update(elapsed, reduced = false) {
            if (!group.visible) return
            for (const post of posts) {
                const motion = sampleFinishPostMotion(post.x, post.z, elapsed, reduced, sampleHeight)
                post.pivot.rotation.set(motion.leanX, 0, motion.leanZ)
                post.foam.forEach((mesh, i) => {
                    const wave = motion.foam[i]
                    mesh.position.y = wave.y
                    mesh.rotation.set(-Math.PI / 2, 0, wave.angle)
                    mesh.scale.set(wave.radius, wave.radius * .84, 1)
                    mesh.material.opacity = wave.opacity
                })
                post.reflection.position.y = motion.reflectionY
                post.reflection.scale.set(.12, .28 * motion.reflectionStretch, 1)
                post.reflection.material.opacity = motion.reflectionOpacity
                post.spray.forEach((mesh, i) => {
                    const drop = motion.splash[i]
                    mesh.visible = drop.visible
                    if (!drop.visible) return
                    mesh.position.set(drop.x, drop.y, drop.z)
                    mesh.scale.setScalar(drop.scale)
                })
            }
        }
        return { group, update }
    }
}
