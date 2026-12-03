import React, { useMemo, useState } from 'react'
import R1Controls from '../../../../src/components/Board/R1Controls'
import ClassicControls from '../../../../src/components/Board/ClassicControls'
import { initialState } from '../../fixtures/gameFixtures'

const noop = () => {}
const moves = { pass: noop, useCard: noop, quickManeuver: noop, recover: noop, resolveSwap: noop }

function InspectionPreview({ edition, waiting }) {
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

export default {
    title: 'Legacy/Gameplay/Card inspection', id: 'components-card-inspection',
    render: args => <InspectionPreview key={args.edition + ':' + args.waiting} {...args}/>,
    args: { edition: 'dynamic', waiting: true },
    argTypes: { edition: { control: 'select', options: ['dynamic', 'fixed', 'classic'] }, waiting: { control: 'boolean' } },
    parameters: { docs: { description: { component: 'Inspect the actual viewer hand and edition-specific card information. Open Cards when waiting. Board commands are inert in this isolated preview.' } } },
}

export const DynamicWaiting = { name: 'Dynamic / waiting' }
export const FixedWaiting = { name: 'Fixed / waiting', args: { edition: 'fixed' } }
export const ClassicWaiting = { name: 'Classic / waiting', args: { edition: 'classic' } }
export const ClassicOpening = { name: 'Classic / opening phase', args: { edition: 'classic', waiting: false } }
