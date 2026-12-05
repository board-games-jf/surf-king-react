import React, { useState } from 'react'
import R1Card from '../../../../../src/components/Board/R1Card'
import R1CardBadges from '../../../../../src/components/Board/R1CardBadges'
import { cardArt, cardTone, freeActionCard } from '../../../../../src/components/Board/r1CardArt'
import { ReviewCanvas, Panel } from '../../../preview/CoastalComponents'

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
    return <ReviewCanvas><Panel><h1>Card face</h1>
        <CardPreview key={[args.name, args.blocked, args.isNew, args.initiallySelected].join(':')} {...args}/>
    </Panel></ReviewCanvas>
}

export default { tags: ['autodocs'],
    title: 'Components/Cards/Faces', id: 'components-cards',
    component: R1Card,
    parameters: { docs: { description: { component: "R1Card is the shared visual identity for faces, compact action cards, thumbnails and backs. The full face retains 5:7 proportions; compact cards retain the native square frame. Use name, variant, side, interactive, accessible description and contextual energy where appropriate. Family symbols, art, and card backs come from the real asset catalog. R1CardBadges supplies new/unavailable state markers; selected and disabled semantics come from the caller. Controls for blocked, isNew and initiallySelected belong to the review fixture, not the R1Card API. A blocked card may still be inspected; it cannot execute an action. Reverse cards must never reveal face details. Do not copy card artwork or implement another face. Test keyboard focus, both themes, meaningful card proportions and real hand context." } } },
    args: { name: 'Island', blocked: false, isNew: false, initiallySelected: false },
    argTypes: {
        name: { control: 'select', options: names }, blocked: { control: 'boolean' },
        isNew: { control: 'boolean' }, initiallySelected: { control: 'boolean' },
    },
}

export const Interactive = { name: 'Interactive face', render: args => <SingleCard {...args}/> }
export const States = {
    name: 'State comparison',
    parameters: { controls: { disable: true } },
    render: () => <ReviewCanvas>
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
    </ReviewCanvas>,
}
export const Gallery = {
    name: 'All R1 artwork',
    parameters: { controls: { disable: true } },
    render: () => <ReviewCanvas>
        <h1>R1 card catalog</h1>
        <p>Maritime family symbols and original artwork. Coconut is exclusive to the Dynamic R1 deck; Fixed and Classic rules are unchanged. Effects and reach are shown only in contextual inspection.</p>
        {categories.map(([tone, label]) => <Panel key={tone}><h2>{label}</h2>
            <div className="sk-next-cards" data-card-category={tone}>
                {names.filter(name => cardTone[name] === tone).map(name => <R1Card key={name} name={name}/>)}
            </div>
        </Panel>)}
        <Panel><h2>Card back · full 5:7</h2><div className="sk-next-cards"><R1Card side="back"/></div></Panel>
        <Panel><h2>Free action · not in deck</h2><div className="sk-next-cards"><R1Card name={freeActionCard}/></div></Panel>
    </ReviewCanvas>,
}

export const Compact = {
    name: 'Compact action cards',
    parameters: { controls: { disable: true } },
    render: () => <ReviewCanvas>
        <h1>Compact card variant</h1>
        <Panel><h2>Recovery commands</h2><div className="sk-next-row" data-compact-recovery>
            <R1Card name={freeActionCard} variant="compact" interactive energy={1} aria-label="Recover free (1 energy)" data-recovery-source="free"/>
            <R1Card name="Lifeguard float" variant="compact" interactive energy={3} aria-label="Use Lifeguard float (3 energy)" data-recovery-source="card"/>
        </div><p>Same artwork and family colors as the full card. The family symbol remains in the upper-left corner; contextual energy sits below the illustration.</p></Panel>
        <Panel><h2>All compact faces</h2><div className="sk-next-row" style={{flexWrap: 'wrap'}} data-compact-catalog>
            {[...names, freeActionCard].map(name => <R1Card key={name} name={name} variant="compact" title={name}/>)}
        </div></Panel>
        <Panel><h2>Card back · compact</h2><R1Card side="back" variant="compact"/></Panel>
    </ReviewCanvas>,
}

export const Backs = {
    name: 'Card backs',
    parameters: { controls: { disable: true } },
    render: () => <ReviewCanvas>
        <h1>Card backs</h1>
        <Panel><h2>Full face and back · 5:7</h2><div className="sk-next-cards">
            <R1Card name="Amulet"/><R1Card side="back"/>
        </div></Panel>
        <Panel><h2>Compact face and back · 48px</h2><div className="sk-next-row">
            <R1Card name="Amulet" variant="compact"/><R1Card side="back" variant="compact"/>
        </div></Panel>
        <p>Both backs reuse the approved full-bleed crown and wave artwork. No hidden card information is rendered.</p>
    </ReviewCanvas>,
}

export const RecoveryArtwork = {
    name: 'Recovery artwork',
    parameters: { controls: { disable: true } },
    render: () => <ReviewCanvas>
        <h1>Recovery across variants</h1>
        <p>Free action, not in the deck. One approved illustration; no energy baked into the image.</p>
        <Panel><h2>Full face and thumbnail</h2><div className="sk-next-cards" data-recovery-variants>
            <R1Card name={freeActionCard}/>
            <div className="r1-received-card"><R1Card name={freeActionCard} variant="thumbnail"/><span>Recovery</span></div>
        </div></Panel>
        <Panel><h2>Compact with and without contextual energy</h2><div className="sk-next-row" data-recovery-compact-variants>
            <R1Card name={freeActionCard} variant="compact"/>
            <R1Card name={freeActionCard} variant="compact" energy={1}/>
        </div></Panel>
    </ReviewCanvas>,
}
