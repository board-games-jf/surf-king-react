import React, { useEffect, useRef, useState } from 'react'
import { HexBadge, FeedbackIcon } from './r1FeedbackVisuals'
import PlayerIcon from './PlayerIcon'

// Consume the same public cues as the 3D renderer, not private cards or rules.
export default function TerrainFeedback2D({ route, energy, activeCellIds }) {
    const seen = useRef({ route: route?.id, energy: energy?.id })
    const [notice, setNotice] = useState(null)
    useEffect(() => {
        const freshRoute = route && route.id > (seen.current.route ?? 0)
        const freshEnergy = energy && energy.id > (seen.current.energy ?? 0)
        seen.current = { route: route?.id, energy: energy?.id }
        if (!freshRoute && !freshEnergy) return
        setNotice({ route: freshRoute ? route : null, energy: freshEnergy ? energy : null })
    }, [route, energy])
    useEffect(() => {
        if (!notice) return
        const timeout = setTimeout(() => setNotice(null), 2400)
        return () => clearTimeout(timeout)
    }, [notice])
    if (!notice) return null
    return <div className="sk-terrain-feedback-2d" role="status">
        {notice.route && <div><PlayerIcon playerId={Number(notice.route.playerId)}/><FeedbackIcon kind="swirl"/>
            <strong>Cyclone · Redirected</strong><HexBadge id={notice.route.via} activeCellIds={activeCellIds}/><FeedbackIcon kind="move"/>
            <HexBadge id={notice.route.to} activeCellIds={activeCellIds}/></div>}
        {notice.energy && <div><PlayerIcon playerId={Number(notice.energy.playerId)}/><FeedbackIcon kind="energy"/>
            <strong>{notice.energy.source}</strong><span>{notice.energy.amount ? (notice.energy.direction === 'gain' ? '+' : '−') + notice.energy.amount + ' energy' :
                notice.energy.direction === 'gain' ? 'Energy full' : 'No additional energy loss'}</span></div>}
    </div>
}
