import React, { useEffect, useRef, useState } from 'react'
import './illustratedBeach.css'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const getReducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(reducedMotionQuery).matches)

export default function IllustratedBeach({ theme = 'light', paused = false }) {
    const [reducedMotion, setReducedMotion] = useState(getReducedMotion)
    const [posterReady, setPosterReady] = useState(false)
    const [videoReady, setVideoReady] = useState(false)
    const [videoFailed, setVideoFailed] = useState(false)
    const video = useRef(null)
    const scene = theme === 'dark' ? 'dusk' : 'day'
    const base = (process.env.PUBLIC_URL || '') + '/scenery/beach-' + scene

    useEffect(() => {
        const media = window.matchMedia?.(reducedMotionQuery)
        if (!media) return undefined
        const update = () => {
            setReducedMotion(media.matches)
            if (media.matches) setVideoReady(false)
        }
        update()
        if (media.addEventListener) {
            media.addEventListener('change', update)
            return () => media.removeEventListener('change', update)
        }
        media.addListener(update)
        return () => media.removeListener(update)
    }, [])

    useEffect(() => {
        const node = video.current
        if (!node) return
        if (paused || reducedMotion || videoFailed) node.pause()
        else node.play()?.catch(() => { /* Keep the poster when autoplay is unavailable. */ })
    }, [paused, reducedMotion, videoFailed])

    return <div className="sk-beach-illustrated" data-illustrated-ready={posterReady || (!reducedMotion && !videoFailed && videoReady)}>
        <img className="sk-beach-illustrated-poster" src={base + '.webp'} alt="" data-ready={posterReady}
            onLoad={() => setPosterReady(true)} onError={() => setPosterReady(false)}/>
        {!reducedMotion && !videoFailed && <video ref={video} className="sk-beach-illustrated-video"
            src={base + '.mp4'} muted loop playsInline preload="metadata" tabIndex={-1}
            data-ready={videoReady} onPlaying={() => setVideoReady(true)}
            onError={() => { setVideoFailed(true); setVideoReady(false) }}/>}
    </div>
}
