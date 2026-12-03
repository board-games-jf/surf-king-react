import React, { useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import R1Card from '../../../src/components/Board/R1Card'
import { Action, Mark, Panel, Seat, Shell } from './CoastalComponents'
import Home from './CoastalHome'
import { ControllerCarousel } from '../../../src/pages/LocalPage/PlayerControllerPicker'

// Candidate primitives: deliberately isolated until visual approval.
// The same components and semantic tokens compose all candidate screens.
const colors = [
    ['Canvas', '--sk-next-canvas'], ['Surface', '--sk-next-surface'],
    ['Raised surface', '--sk-next-raised'], ['Text', '--sk-next-text'],
    ['Muted text', '--sk-next-muted'], ['Primary action', '--sk-next-action'],
    ['Focus', '--sk-next-focus'], ['Danger', '--sk-next-danger'], ['Sun', '--sk-next-sun'], ['Coral', '--sk-next-coral'],
]
function Foundations() {
    return <Shell><main className="sk-next-content">
        <p className="sk-next-eyebrow">01 / Visual direction</p>
        <h1>Surf King — Visual direction</h1>
        <p className="sk-next-lead">A calm, contemporary surf experience. Soft white and sand surfaces, clean typography, ocean-blue actions and carefully placed tropical accents let the original artwork breathe. Dark mode follows the same rhythm.</p>
        <Panel className="sk-next-brand-reference"><Mark/><div><h2>Original brand, shared visual language</h2><p>The crown supplies a restrained sunny accent; ocean blue and turquoise guide interaction. The original artwork retains its richness, while the surrounding interface stays calm and clear.</p></div></Panel>
        <Panel><h2>Semantic colors</h2><div className="sk-next-grid">{colors.map(([label, variable]) =>
            <div className="sk-next-swatch" key={variable}><span style={{ background: 'var(' + variable + ')' }}/><strong>{label}</strong><small>{variable}</small></div>)}</div></Panel>
        <Panel><h2>Player colors · unchanged</h2><div className="sk-next-grid">{PLAYER_BOARD_COLORS.map((color, i) =>
            <Seat key={color} number={i + 1} color={color}><small>{color}</small></Seat>)}</div></Panel>
        <Panel><h2>Type, spacing and shape</h2><div className="sk-next-type-example"><p className="sk-next-eyebrow">Round 02 / Competition</p><h1>Make your move.</h1><h2>Your turn</h2><p>Choose an action and inspect the board.</p><small>Waiting for the next player</small></div>
            <div className="sk-next-spacing">{[4, 8, 12, 16, 24, 32, 48].map(n => <div key={n}><span style={{ width: n, height: n }}/><small>{n}px</small></div>)}</div></Panel>
    </main></Shell>
}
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
export default { title: 'Design Proposal/Surf King', parameters: { layout: 'fullscreen' }, argTypes: { onGameAction: { action: 'game action' } } }
export const VisualDirection = { name: '01 - Visual direction', render: () => <Foundations/> }
export const ComponentLibrary = { name: '02 - Component library', render: () => <Components/> }
const playerScreenDocs = { docs: { description: { story: 'Player-facing presentation only. Sign-in, profile and game setup use local scenario data. Submit emits the actual setup shape to Storybook Actions; no provider, real room, match or account command is connected. The private lobby consumes local room projections and emits scenario commands; the copyable sample invitation is intentionally invalid for production. No live invitations, membership, readiness, or game start. Developer destinations are navigation-only pending redesign. Privacy and Terms link to the current repository documents, which remain drafts.' } } }
export const HomeScreen = { parameters: playerScreenDocs, name: '03 - Public home', render: args => <Home onGameAction={args.onGameAction}/> }
export const DevelopmentHome = { parameters: playerScreenDocs, name: '04 - Development home', render: args => <Home development onGameAction={args.onGameAction}/> }
export const OnlineIdentity = { parameters: playerScreenDocs, name: '05 - Online identity', render: () => <Home/> }
export const ReturningPlayer = { parameters: playerScreenDocs, name: '06 - Returning player', render: args => <Home onGameAction={args.onGameAction} initialIdentity={{ nickname: 'Alex', guest: false, avatar: 'google', hasMatch: true }}/> }

export const OnlineSetup = { parameters: playerScreenDocs, name: '07 - Online setup', render: args => <Home onGameAction={args.onGameAction} initialIdentity={{ nickname: 'Alex', guest: false, avatar: 'google' }}/> }

export const PrivateRoom = {
    name: '08 - Private room',
    parameters: playerScreenDocs,
    args: { scenario: 'waiting' },
    argTypes: { scenario: { control: 'select', options: ['waiting', 'ready', 'member', 'reconnecting', 'rematch'] } },
    render: args => <Home key={args.scenario} initialLobby={args.scenario} initialIdentity={{ nickname: args.scenario === 'member' ? 'Kai' : 'Alex', guest: false, avatar: 'google' }} onGameAction={args.onGameAction}/>,
}

function ControllerCarouselDemo() {
    const [value, setValue] = useState('hard')
    return <Shell><main className="sk-next-content"><Panel>
        <h2>Participant controller</h2>
        <div className="sk-controller-review-width" style={{ width: "100%", maxWidth: 720 }}><ControllerCarousel value={value} onChange={setValue} label="Player 2"/></div>
        <ControllerCarousel value="human" disabled onChange={() => {}} label="Locked seat"/>
    </Panel></main></Shell>
}
export const ParticipantController = { name: '09 - Participant controller', render: () => <ControllerCarouselDemo/> }
