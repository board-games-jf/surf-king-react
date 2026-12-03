import React, { useEffect, useMemo, useState } from 'react'
import HexInspector from '../../../src/components/Board/HexInspector'
import { getEditionHexInspection } from '../../../src/components/Board/editionHexInspection'
import { placeHexInspector } from '../../../src/components/Board/r1HexActions'
import { hexInspectionFixture } from '../fixtures/hexInspectionFixtures'
import CoastalGameSurface from './CoastalGameSurface'

// The same inspector and placement helper are mounted by Board in both views.
// Selection is local UI state; confirming captures a key, never a game move.
export default function HexInspectorPreview({ edition, scenario, theme }) {
    const { G, ctx, id } = useMemo(() => hexInspectionFixture(edition, scenario), [edition, scenario])
    const inspection = useMemo(() => getEditionHexInspection(G, ctx, id), [G, ctx, id])
    const [viewport, setViewport] = useState(() => [window.innerWidth, window.innerHeight])
    const [closed, setClosed] = useState(false)
    const [confirmed, setConfirmed] = useState('')
    useEffect(() => {
        const resize = () => setViewport([window.innerWidth, window.innerHeight])
        window.addEventListener('resize', resize)
        return () => window.removeEventListener('resize', resize)
    }, [])
    const [width, height] = viewport
    const placement = placeHexInspector(width, height, width / 2, height / 2)
    return <CoastalGameSurface theme={theme}>
        <div className={'surf-match sk-hex-review ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}
            data-confirmed-option={confirmed} data-review-closed={closed}>
            {!closed && <HexInspector {...inspection} placement={placement}
                onConfirm={setConfirmed} onClose={() => setClosed(true)}/>}
        </div>
    </CoastalGameSurface>
}
