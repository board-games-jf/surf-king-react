import React, { useEffect, useState } from 'react'
import { BOARD_LAYOUT } from '../../map/layout/boardLayout'
import manifest from '../../map/layout/board-layout.json'
import { sampleBoardTravel } from '../../map/contract/sampleBoardTravel'
import { sampleLifecycleMotion } from '../../map/views/Board3D/surferMotion'

const radius = manifest.hexRadius, halfHeight = Math.sqrt(3) * radius / 2
const scale = Math.min(2 * radius / 400, 2 * halfHeight / 340)

// A top-level SVG layer keeps traveling markers above every hex and preserves
// hit-testing on the authoritative cells. Only this small layer ticks.
export default function AnimatedRiders2D({ players, motions, lifecycleMotions = [], renderRiders, activeCellIds }) {
    const [, setFrame] = useState(0)
    const moving = motions.length > 0 || lifecycleMotions.length > 0
    useEffect(() => {
        if (!moving) return
        let frame
        const tick = () => { setFrame(value => value + 1); frame = requestAnimationFrame(tick) }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [moving])
    const now = Date.now()
    const offsets = {}
    for (const motion of motions) {
        const occupants = players.filter(p => p.cellPosition === motion.to)
        const slot = occupants.findIndex(p => p.position === motion.playerId)
        const offset = occupants.length > 1 ? (slot === 0 ? -85 : 85) * scale : 0
        const target = BOARD_LAYOUT[motion.to]
        const sample = sampleBoardTravel(motion, now, false, 0, offset)
        if (sample && target) offsets[motion.playerId] = {
            x: (sample.x - target.x - offset) / scale,
            y: (sample.z - target.z - sample.lift * .18) / scale,
            rotation: motion.kind === 'route' ? -sample.heading * 180 / Math.PI : null
        }
    }
    for (const motion of lifecycleMotions) {
        offsets[motion.playerId] = { ...offsets[motion.playerId], fall: sampleLifecycleMotion(motion, now).value }
    }
    const cells = [...new Set(players.map(p => p.cellPosition))].filter(id => Number.isInteger(id) && BOARD_LAYOUT[id] && (!activeCellIds || activeCellIds.includes(id)))
    return <g pointerEvents="none" data-rider-layer="true">
        {cells.map(id => <svg key={id} x={BOARD_LAYOUT[id].x - radius} y={BOARD_LAYOUT[id].z - halfHeight}
            width={2 * radius} height={2 * halfHeight} viewBox="0 0 400 340" overflow="visible">
            {renderRiders(id, offsets)}
        </svg>)}
    </g>
}
