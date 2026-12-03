import React, { useMemo, useState } from 'react'
import R1Controls from '../../../src/components/Board/R1Controls'
import ClassicControls from '../../../src/components/Board/ClassicControls'
import { initialState } from '../fixtures/gameFixtures'

const noop = () => {}
const moves = { pass: noop, useCard: noop, quickManeuver: noop, recover: noop, resolveSwap: noop }

export default function InspectionPreview({ edition, waiting }) {
    const { G, ctx, viewer } = useMemo(() => {
        const { G, ctx } = initialState(edition, 4)
        const viewer = waiting ? (Number(ctx.currentPlayer) + 1) % 4 : Number(ctx.currentPlayer)
        return { G, ctx, viewer }
    }, [edition, waiting])
    const [selection, setSelection] = useState(null)
    const props = { G, ctx, moves, viewerPlayerId: viewer, selection, setSelection, onTarget: noop,
        onCard: noop, onPass: noop, onCancel: noop }
    return <div className="r1-local-history-game"><div className={'surf-match ' + (edition === 'classic' ? 'surf-match-classic' : 'surf-match-r1')}>
        {edition === 'classic' ? <ClassicControls {...props}/> : <R1Controls {...props}/>}
    </div></div>
}

