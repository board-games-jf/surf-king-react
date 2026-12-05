import React, { useState } from 'react'
import CloseButton from '../../../../src/components/Board/CloseButton'
import { Action, Panel, Shell } from '../../preview/CoastalComponents'
function Components() {
    const [selected, setSelected] = useState('Friends')
    const [nickname, setNickname] = useState('')
    const [notice, setNotice] = useState('No action yet')
    const [dismissals, setDismissals] = useState(0)
    return <Shell><main className="sk-next-content">
        <h1>Interface toolkit</h1>
        <Panel><h2>Actions</h2><div className="sk-next-row">
            <Action onClick={() => setNotice('Primary selected')}>Play match <span aria-hidden="true">→</span></Action>
            <Action tone="secondary" onClick={() => setNotice('Secondary selected')}>Customize</Action>
            <Action tone="quiet" onClick={() => setNotice('Quiet selected')}>Back</Action>
            <Action tone="danger" onClick={() => setNotice('Destructive preview selected')}>Leave game</Action>
            <Action disabled>Coming soon</Action>
        </div><output aria-live="polite">{notice}</output></Panel>
        <Panel><h2>Close control</h2><p>Shared dismiss action. Hover with a mouse, press with a finger or use the keyboard.</p>
            <div className="sk-next-row" data-close-review>
                <CloseButton label="Close example" onClick={() => setDismissals(value => value + 1)}/>
                <CloseButton label="Disabled close example" disabled onClick={() => setDismissals(value => value + 1)}/>
                <output aria-live="polite">Dismissals: {dismissals}</output>
            </div>
        </Panel>
        <Panel><h2>Selection and forms</h2><div role="group" aria-label="Play preference" className="sk-next-row">
            {['Friends', 'Bots'].map(value => <Action key={value} tone="secondary" aria-pressed={selected === value} onClick={() => setSelected(value)}>{value}</Action>)}
        </div><label className="sk-next-field">Nickname<input value={nickname} onChange={event => setNickname(event.target.value)} placeholder="Choose a nickname"/></label><small>Display name, not an account credential.</small>
        <div className="sk-next-notice" role="status">Selected: {selected}{nickname && ' · ' + nickname}</div></Panel>
        <Panel><h2>Feedback and status</h2><div className="sk-next-row"><span className="sk-next-chip">Ready</span><span className="sk-next-chip">Waiting</span><span className="sk-next-chip sk-next-chip--alert">Reconnecting</span></div><p className="sk-next-notice">Your connection was interrupted. Game actions remain unavailable.</p></Panel>
    </main></Shell>
}

export default { title: 'Components/Interface toolkit' }
export const ComponentLibrary = { name: 'Component library', render: () => <Components/> }
