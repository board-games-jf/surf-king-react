import React from 'react'
import R1Card from '../../../../src/components/Board/R1Card'
import { freeActionCard } from '../../../../src/components/Board/r1CardArt'
import { Shell, Panel } from '../../preview/CoastalComponents'

export default { title: 'Legacy/Design comparisons/Card energy placement', id: 'legacy-card-energy-placement' }

// Both candidates render the production component at actual command dimensions.
// The historical top variant is retained only for visual comparison.
export const EnergyPlacement = {
    name: 'Energy placement comparison',
    parameters: { controls: { disable: true } },
    render: () => <Shell><main className="sk-next-content">
        <h1>Compact energy placement</h1>
        <p>Actual shared cards at 48px. Bottom is the approved gameplay layout; top is historical.</p>
        <Panel><div data-card-visual-review>
            {['top', 'bottom'].map(placement => <section key={placement} data-review-placement={placement}>
                <h2>{placement === 'top' ? 'Top · previous' : 'Bottom · approved'}</h2>
                <div className="sk-next-row">
                    <R1Card name={freeActionCard} variant="compact"/>
                    <R1Card name={freeActionCard} variant="compact" energy={1} energyPlacement={placement}/>
                    <R1Card name="Lifeguard float" variant="compact" energy={3} energyPlacement={placement}/>
                    <R1Card side="back" variant="compact"/>
                </div>
            </section>)}
        </div></Panel>
    </main></Shell>,
}
