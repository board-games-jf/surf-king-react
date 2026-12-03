import React, { useState } from 'react'
import DiscardPanel from '../../../../src/components/Board/DiscardPanel'
import { describeClassicCard } from '../../../../src/components/Board/classicCardDescriptions'

const sample = [{ id: 'a', Name: 'Stone' }, { id: 'b', Name: 'Island' }, { id: 'c', Name: 'Bottled water' }]

function DiscardPreview({ empty }) {
    const [open, setOpen] = useState(true)
    return <div className="surf-match surf-match-classic" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <section className="surf-hud sk-classic-controls" style={{ width: 'min(430px, 100%)', boxSizing: 'border-box' }}>
            <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>Discard {empty ? 0 : sample.length}</button>
            {open && <DiscardPanel cards={empty ? [] : sample} describe={describeClassicCard} onClose={() => setOpen(false)}/>}
        </section>
    </div>
}

export default {
    title: 'Legacy/Gameplay/Discard', id: 'components-discard',
    component: DiscardPanel,
    render: args => <DiscardPreview key={String(args.empty)} {...args}/>,
    args: { empty: false },
    argTypes: { empty: { control: 'boolean' } },
    parameters: { docs: { description: { component: 'Isolated Classic discard display using sample public card faces, not a saved match.' } } },
}
export const Populated = { name: 'Public cards' }
export const Empty = { name: 'Empty pile', args: { empty: true } }
