import React, { useEffect, useRef } from 'react'
import { advanceScene, drawBeach, themeMix } from './beachScene.mjs'

// A single owned clock keeps the water continuous across theme and size changes.
export default function BeachScene({ theme, paused }) {
    const canvas = useRef(null)
    const inputs = useRef({ theme, paused })
    const scene = useRef({ time:3, mix:themeMix(theme) })
    useEffect(() => { inputs.current = { theme, paused } }, [theme, paused])
    useEffect(() => {
        const node = canvas.current
        if (!node || typeof Path2D === 'undefined') return undefined
        let context
        try { context = node.getContext('2d') } catch { return undefined }
        if (!context) return undefined
        const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
        let frame = 0, last = null, dirty = true, failed = false
        let paintedTime, paintedMix
        const resize = () => {
            const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
            const width = Math.max(1,Math.round(node.clientWidth*ratio))
            const height = Math.max(1,Math.round(node.clientHeight*ratio))
            if (node.width !== width || node.height !== height) {
                node.width = width; node.height = height; dirty = true
            }
        }
        const paint = now => {
            if (failed || document.hidden) { last = null; frame = 0; return }
            if (last !== null && now-last < 1000/30-1) {
                frame = requestAnimationFrame(paint); return
            }
            const elapsed = last === null ? 0 : (now-last)/1000
            last = now
            const target = themeMix(inputs.current.theme)
            const still = inputs.current.paused || Boolean(media?.matches)
            scene.current = advanceScene(scene.current,elapsed,target,still)
            const { time,mix } = scene.current
            if (dirty || time !== paintedTime || mix !== paintedMix) {
                try {
                    drawBeach(context,node.width,node.height,time,mix)
                    paintedTime = time; paintedMix = mix; dirty = false
                    node.dataset.ready = 'true'
                    node.dataset.sceneMix = String(mix)
                    node.dataset.sceneTime = String(time)
                } catch {
                    // Preserve the original landscape on an unsupported or lost context.
                    node.dataset.ready = 'false'; failed = true; frame = 0; return
                }
            }
            frame = requestAnimationFrame(paint)
        }
        const visibility = () => {
            cancelAnimationFrame(frame); frame = 0; last = null
            if (!document.hidden && !failed) frame = requestAnimationFrame(paint)
        }
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
        observer?.observe(node)
        window.addEventListener('resize',resize)
        document.addEventListener('visibilitychange',visibility)
        resize(); visibility()
        return () => {
            cancelAnimationFrame(frame); observer?.disconnect()
            window.removeEventListener('resize',resize)
            document.removeEventListener('visibilitychange',visibility)
        }
    }, [])
    return <canvas ref={canvas} className="sk-beach-canvas" data-ready="false" aria-hidden="true"/>
}
