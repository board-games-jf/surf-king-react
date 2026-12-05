import React from 'react'
import EnergyMeter from '../../../../../src/components/Board/EnergyMeter'
import { MAX_ENERGY as CLASSIC_CAP } from '../../../../../src/game/SurfKingGame'
import { MAX_ENERGY as R1_CAP } from '../../../../../src/game/r1/SurfKingR1'
import { useReviewMode } from '../../../preview/ReviewTheme'
import { ReviewCanvas, Panel } from '../../../preview/CoastalComponents'
import '../../../preview/coastalGameplay.css'

function EnergyReview({ density, energy, change }) {
    const { edition } = useReviewMode()
    const cap = edition === 'classic' ? CLASSIC_CAP : R1_CAP
    const current = Math.min(energy, cap)
    return <ReviewCanvas>
        <h1>Energy</h1>
        <Panel><h2>Interactive value</h2>
            <EnergyMeter energy={current} cap={cap} density={density}
                lost={change === 'loss' ? Math.min(2, cap - current) : 0}
                gained={change === 'gain' ? Math.min(2, current) : 0}/>
        </Panel>
        <Panel><h2>Complete range</h2>
            <div className="sk-next-grid">{Array.from({ length: cap + 1 }, (_, value) =>
                <div key={value}><EnergyMeter energy={value} cap={cap} density={density}/></div>)}</div>
        </Panel>
        <Panel><h2>Resolved change</h2>
            <div className="sk-next-grid">
                <div><p>Energy lost</p><EnergyMeter energy={2} cap={cap} lost={2} density={density}/></div>
                <div><p>Energy gained</p><EnergyMeter energy={cap} cap={cap} gained={2} density={density}/></div>
            </div>
        </Panel>
    </ReviewCanvas>
}

export default { tags: ['autodocs'],
    title: 'Components/Players/Energy', id: 'current-energy', component: EnergyReview,
    parameters: { docs: { description: { component: "Use the real EnergyMeter for current energy and authoritative edition capacity. The meter accepts energy, cap, density (full, compact, auto), resolved lost/gained counts, a localized accessible label and decorative mode when the surrounding component already conveys the value. Classic and R1 capacities come from the engine constants. Do not use this component for a signed terrain/card delta or calculate rule outcomes inside it. The icon and current numeric value remain meaningful in compact layouts; segments show capacity and resolved changes. The story controls change fixture values; test both themes, all valid values, narrow and spacious layouts and reduced motion." } } },
    args: { density: 'full', energy: 3, change: 'none' },
    argTypes: {
        density: { control: 'inline-radio', options: ['full', 'compact', 'auto'] },
        energy: { control: { type: 'range', min: 0, max: 5, step: 1 } },
        change: { control: 'inline-radio', options: ['none', 'loss', 'gain'] },
    },
}
export const States = { name: 'States and changes' }
export const Compact = { name: 'Compact', args: { density: 'compact' } }
export const Responsive = { name: 'Responsive', args: { density: 'auto' }, parameters: { viewport: { defaultViewport: 'mobileSmall' } } }
