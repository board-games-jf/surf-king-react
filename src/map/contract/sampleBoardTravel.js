import manifest from '../layout/board-layout.json'
import { BOARD_LAYOUT } from '../layout/boardLayout'
import { sampleCycloneTravel, sampleGlideTravel, sharedTravelProgress } from '../views/Board3D/surferMotion'

// Pure planar visual sample of a public movement descriptor.
export function sampleBoardTravel(motion, now, reduced = false, fromOffset = 0, toOffset = 0) {
    const from = BOARD_LAYOUT[motion.from], to = BOARD_LAYOUT[motion.to]
    const via = BOARD_LAYOUT[motion.via]
    if (!from || !to || (motion.kind === 'route' && !via)) return null
    const a = { x: from.x + fromOffset, z: from.z }, b = { x: to.x + toOffset, z: to.z }
    const progress = sharedTravelProgress(motion, now, reduced)
    return motion.kind === 'route'
        ? sampleCycloneTravel(progress, a, via, b, Math.atan2(a.z - via.z, via.x - a.x), 0, reduced)
        : sampleGlideTravel(progress, a, b, reduced, motion.style, manifest.hexRadius)
}
