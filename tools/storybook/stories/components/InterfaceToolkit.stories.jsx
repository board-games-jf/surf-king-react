import React, { useState } from 'react'
import { cardArt } from '../../../../src/components/Board/r1CardArt'
import R1Card from '../../../../src/components/Board/R1Card'
import { Action, Panel, Shell } from '../../preview/CoastalComponents'
function Components() {
    const [selected, setSelected] = useState('Friends')
    const [nickname, setNickname] = useState('')
    const [notice, setNotice] = useState('No action yet')
    const [card, setCard] = useState(null)
    const names = Object.keys(cardArt).slice(0, 4)
    return <Shell><main className="sk-next-content">
        <p className="sk-next-eyebrow">02 / Component library</p><h1>Interface toolkit</h1>
        <Panel><h2>Actions</h2><div className="sk-next-row">
            <Action onClick={() => setNotice('Primary selected')}>Play match <span aria-hidden="true">→</span></Action>
            <Action tone="secondary" onClick={() => setNotice('Secondary selected')}>Customize</Action>
            <Action tone="quiet" onClick={() => setNotice('Quiet selected')}>Back</Action>
            <Action tone="danger" onClick={() => setNotice('Destructive preview selected')}>Leave game</Action>
            <Action disabled>Coming soon</Action>
        </div><output aria-live="polite">{notice}</output></Panel>
        <Panel><h2>Selection and forms</h2><div role="group" aria-label="Play preference" className="sk-next-row">
            {['Friends', 'Bots'].map(value => <Action key={value} tone="secondary" aria-pressed={selected === value} onClick={() => setSelected(value)}>{value}</Action>)}
        </div><label className="sk-next-field">Nickname<input value={nickname} onChange={event => setNickname(event.target.value)} placeholder="Choose a nickname"/></label><small>Display name, not an account credential.</small>
        <div className="sk-next-notice" role="status">Selected: {selected}{nickname && ' · ' + nickname}</div></Panel>
        <Panel><h2>Cards · original art</h2><p>Existing R1 card component and artwork, not newly generated cards.</p><div className="sk-next-cards">
            {names.map(name => <R1Card key={name} name={name} interactive aria-pressed={card === name} onClick={() => setCard(card === name ? null : name)}/>)}
        </div></Panel>
        <Panel><h2>Feedback and status</h2><div className="sk-next-row"><span className="sk-next-chip">Ready</span><span className="sk-next-chip">Waiting</span><span className="sk-next-chip sk-next-chip--alert">Reconnecting</span></div><p className="sk-next-notice">Your connection was interrupted. Game actions remain unavailable.</p></Panel>
    </main></Shell>
}

export default { title: 'Components/Interface toolkit' }
export const ComponentLibrary = { name: 'Component library', render: () => <Components/> }
