import React, { useState } from 'react'
import R1Card from '../../../../src/components/Board/R1Card'
import R1CardBadges from '../../../../src/components/Board/R1CardBadges'
import { cardArt, cardTone } from '../../../../src/components/Board/r1CardArt'
import { Shell, Panel } from '../../preview/CoastalComponents'

const names = Object.keys(cardArt)
const categories = [
    ['attack', 'Attack'], ['obstacle', 'Obstacles'], ['protection', 'Protection'],
    ['recovery', 'Recovery'], ['move', 'Movement'], ['jump', 'Jump and exchange'],
]

function CardPreview({ name, blocked = false, isNew = false, initiallySelected = false }) {
    const [selected, setSelected] = useState(initiallySelected)
    const [unread, setUnread] = useState(isNew)
    const [inspected, setInspected] = useState(false)
    return <>
        <div className="r1-floating-hud sk-card-preview-hud">
            <div className="r1-hand sk-next-cards" aria-label="Card preview">
                <R1Card interactive name={name} aria-label={name} aria-disabled={blocked}
                    aria-pressed={!blocked && selected} data-new-card={unread || undefined}
                    onClick={() => { setUnread(false); setInspected(true); if (!blocked) setSelected(value => !value) }}>
                    <R1CardBadges isNew={unread} blocked={blocked}/>
                </R1Card>
            </div>
        </div>
        {inspected && <p role="status">{blocked ? 'Inspected (unavailable)' : 'Inspected'}: {name}</p>}
    </>
}

function SingleCard(args) {
    return <Shell><main className="sk-next-content"><Panel><h1>Card face</h1>
        <CardPreview key={[args.name, args.blocked, args.isNew, args.initiallySelected].join(':')} {...args}/>
    </Panel></main></Shell>
}

export default {
    title: 'Components/Cards',
    component: R1Card,
    args: { name: 'Island', blocked: false, isNew: false, initiallySelected: false },
    argTypes: {
        name: { control: 'select', options: names }, blocked: { control: 'boolean' },
        isNew: { control: 'boolean' }, initiallySelected: { control: 'boolean' },
    },
}

export const Interactive = { name: 'Interactive face', render: args => <SingleCard {...args}/> }
export const Selected = { name: 'Selected face', args: { initiallySelected: true }, render: Interactive.render }
export const Blocked = { name: 'Blocked face', args: { name: 'Tsunami', blocked: true }, render: Interactive.render }
export const New = { name: 'New card', args: { name: 'Energy x2', isNew: true }, render: Interactive.render }
export const NewBlocked = { name: 'New and blocked', args: { name: 'Tsunami', blocked: true, isNew: true }, render: Interactive.render }
export const States = {
    name: 'State comparison',
    parameters: { controls: { disable: true } },
    render: () => <Shell><main className="sk-next-content">
        <h1>Card states</h1>
        <div className="sk-card-state-grid">
            {[
                ['Available', {}], ['Selected', { initiallySelected: true }],
                ['Unavailable / inspectable', { blocked: true }], ['New', { isNew: true }],
                ['New and unavailable', { isNew: true, blocked: true }],
            ].map(([label, args]) => <Panel key={label}><h2>{label}</h2><CardPreview name="Island" {...args}/></Panel>)}
            <Panel><h2>Read-only face</h2><div className="sk-next-cards"><R1Card name="Island"/></div></Panel>
            <Panel><h2>Contextual thumbnail</h2><div className="r1-received-card"><R1Card name="Island" variant="thumbnail"/><span>Received <strong>Island</strong></span></div></Panel>
        </div>
        <p>Hover and keyboard focus use the real hand styles. The used-card check belongs to the hand toggle, not an individual face.</p>
    </main></Shell>,
}
export const Gallery = {
    name: 'All R1 artwork',
    parameters: { controls: { disable: true } },
    render: () => <Shell><main className="sk-next-content">
        <h1>R1 card catalog</h1>
        <p>Maritime family symbols and original artwork. Effects and reach are shown only in contextual inspection.</p>
        {categories.map(([tone, label]) => <Panel key={tone}><h2>{label}</h2>
            <div className="sk-next-cards" data-card-category={tone}>
                {names.filter(name => cardTone[name] === tone).map(name => <R1Card key={name} name={name}/>)}
            </div>
        </Panel>)}
    </main></Shell>,
}
