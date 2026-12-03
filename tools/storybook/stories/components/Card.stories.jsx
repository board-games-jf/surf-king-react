import React, { useState } from 'react'
import R1Card from '../../../../src/components/Board/R1Card'
import { cardArt } from '../../../../src/components/Board/r1CardArt'

const names = Object.keys(cardArt)

function CardPreview({ name, blocked }) {
    const [selected, setSelected] = useState(false)
    return <div className="surf-match surf-match-r1">
        <div className="r1-floating-hud">
            <div className="r1-hud-dock">
                <div className="r1-hand" aria-label="Card preview">
                    <R1Card interactive name={name} aria-label={name} aria-disabled={blocked}
                        aria-pressed={!blocked && selected} onClick={() => { if (!blocked) setSelected(value => !value) }}/>
                </div>
            </div>
        </div>
    </div>
}

export default {
    title: 'Components/Cards',
    component: R1Card,
    args: { name: 'Island', blocked: false },
    argTypes: { name: { control: 'select', options: names }, blocked: { control: 'boolean' } },
}

export const Interactive = { name: 'Interactive face', render: args => <CardPreview key={args.name + ':' + args.blocked} {...args}/> }
export const Blocked = { name: 'Blocked face', args: { name: 'Tsunami', blocked: true }, render: Interactive.render }
export const Gallery = {
    name: 'All R1 artwork',
    parameters: { controls: { disable: true } },
    render: () => <div className="surf-match surf-match-r1">
        <div className="r1-floating-hud">
            <div className="r1-hand" style={{ width: '100%', flexWrap: 'wrap', justifyContent: 'center', maxHeight: '100%', overflowY: 'auto' }}>
                {names.map(name => <R1Card key={name} name={name} interactive aria-disabled="true" aria-label={name}/>)}
            </div>
        </div>
    </div>,
}
