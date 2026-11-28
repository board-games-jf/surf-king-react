import * as THREE from 'three'
import { sampleVictoryWave, WAVE_HALF_WIDTH, WAVE_SECTION_END } from './victoryWaveProfile'

const clamp = value => Math.max(0, Math.min(1, value))
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t) }

// Paint the foam directly on the curled surface: no overlapping meshes or
// beige sunset-lit foam patches. Geometry and world-space travel are unchanged.
export function victoryFoamWeight(x, section) {
  const center = 7.15 + .26 * Math.sin(x * 5.1) + .12 * Math.sin(x * 13.7)
  const width = .63 + .20 * Math.sin(x * 8.3 + 1)
  const band = 1 - smooth((Math.abs(section - center) - width * .35) / width)
  const lace = .68 + .32 * Math.sin(x * 27 + section * 8) ** 2
  const edge = 1 - smooth((Math.abs(x) / WAVE_HALF_WIDTH - .73) / .27)
  return clamp(band * lace * edge)
}

export function createVictoryWave(scene) {
  const group = new THREE.Group()
  group.name = 'victory-shoreward-wave'
  group.visible = false
  const deep = new THREE.Color('#07547c'), face = new THREE.Color('#148eaf')
  const crest = new THREE.Color('#79deea'), base = new THREE.Color('#36a8b0')
  const foam = new THREE.Color('#f1fbff'), color = new THREE.Color()
  const positions = [], colors = [], indices = []
  const nx = 144, ns = 168
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ns; j++) {
    const x = (i / nx * 2 - 1) * WAVE_HALF_WIDTH
    const section = j / ns * WAVE_SECTION_END
    const point = sampleVictoryWave(x, section)
    const h = clamp(point.y / 2.1)
    positions.push(point.x, point.y, point.z)
    color.copy(base).lerp(deep, smooth(h / .28))
      .lerp(face, smooth((h - .25) / .48))
      .lerp(crest, smooth((h - .68) / .32))
    const shimmer = .045 * Math.sin(x * 6 + section * 2.4) + .025 * Math.sin(x * 17 - section * 5)
    color.multiplyScalar(1 + shimmer).lerp(foam, victoryFoamWeight(x, section))
    color.toArray(colors, colors.length)
    if (i < nx && j < ns) {
      const a = i * (ns + 1) + j, b = a + ns + 1
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })
  group.add(new THREE.Mesh(geometry, material))
  scene.add(group)
  return { update(motion) {
    group.visible = motion.wave > .015
    group.position.set(motion.waveCenterX, .015, motion.waveCenterZ)
    group.scale.set(1, motion.wave, 1)
  } }
}
