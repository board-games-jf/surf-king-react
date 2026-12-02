import React, { useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import R1Card from '../../../src/components/Board/R1Card'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import './coastalDirection.css'

// Candidate primitives: deliberately isolated until visual approval.
// The same components and semantic tokens compose all candidate screens.
const colors = [
    ['Canvas', '--sk-next-canvas'], ['Surface', '--sk-next-surface'],
    ['Raised surface', '--sk-next-raised'], ['Text', '--sk-next-text'],
    ['Muted text', '--sk-next-muted'], ['Primary action', '--sk-next-action'],
    ['Focus', '--sk-next-focus'], ['Danger', '--sk-next-danger'], ['Sun', '--sk-next-sun'], ['Coral', '--sk-next-coral'],
]
function Mark() {
    return <img className="sk-next-mark" src={cardBack} alt="Surf King"/>
}
function Action({ tone = 'primary', children, ...props }) {
    return <button type="button" className={'sk-next-action sk-next-action--' + tone} {...props}>{children}</button>
}
function Panel({ children, className = '' }) {
    return <section className={'sk-next-panel ' + className}>{children}</section>
}
function Seat({ color, number, children }) {
    return <div className="sk-next-seat"><span className="sk-next-seat-dot" style={{ backgroundColor: color }} aria-hidden="true"/><strong>Player {number}</strong>{children}</div>
}
function Shell({ children, onHome }) {
    const [theme, setTheme] = useState('light')
    return <div className="sk-next" data-theme={theme}><header className="sk-next-top">
        <Mark/><span className="sk-next-review-label">Design candidate · Storybook</span>
        <div className="sk-next-row sk-next-theme" role="group" aria-label="Color theme">
            <Action tone="secondary" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>☀ Light</Action>
            <Action tone="secondary" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>☾ Dark</Action>
        </div>
        {onHome && <Action tone="quiet" onClick={onHome}>Back home</Action>}
    </header>{children}</div>
}
function Foundations() {
    return <Shell><main className="sk-next-content">
        <p className="sk-next-eyebrow">01 / Visual direction</p>
        <h1>Surf King — Visual direction</h1>
        <p className="sk-next-lead">A sunny surf-game interface with turquoise ocean, warm sand, vivid blue and sunlit accents. Switch to Dark for the same design at dusk. The original Surf King card-back branding and artwork remain unchanged.</p>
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
function Home({ development = false }) {
    const [destination, setDestination] = useState('')
    const [selected, setSelected] = useState('Friends')
    if (destination) return <Shell onHome={() => setDestination('')}><main className="sk-next-content">
        <p className="sk-next-eyebrow">Navigation preview</p><h1>{destination}</h1>
        <p className="sk-next-lead">Design review only. No account, room, match or production navigation is created.</p>
        {destination === 'Play online' && <Panel><h2>How do you want to play?</h2><div className="sk-next-row" role="group" aria-label="Online preference">
            {['Friends', 'Bots'].map(value => <Action key={value} tone="secondary" aria-pressed={selected === value} onClick={() => setSelected(value)}>{value}</Action>)}
            <Action disabled>Quick Play · Coming soon</Action>
        </div></Panel>}
        <Action onClick={() => setDestination('')}>Return to home</Action>
    </main></Shell>
    return <Shell><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">The surfing board game</p>
                <h1>Own the<br/>next <em>wave.</em></h1>
                <p className="sk-next-lead">Ride the ocean. Outsmart your rivals. Race to the beach.</p>
                <div className="sk-next-row"><Action onClick={() => setDestination('Play online')}>Play online <span aria-hidden="true">→</span></Action>{development && <Action tone="secondary" onClick={() => setDestination('Play local')}>Play local</Action>}</div>
                <small>{development ? 'Development only · local play needs no account.' : 'Invite friends or challenge online bots.'}</small>
            </div>
            <div className="sk-next-hero-art" aria-hidden="true"><div className="sk-next-sun"/><svg viewBox="0 0 420 340" preserveAspectRatio="xMidYMid slice">
                <path d="M-40 260Q90 245 156 112Q209 26 289 100Q342 155 450 90V360H-40Z" fill="var(--sk-next-wave)"/>
                <path d="M-30 279Q97 258 174 145Q221 73 286 136Q339 185 450 135" fill="none" stroke="var(--sk-next-foam)" strokeWidth="6"/>
                <path d="M-30 310Q100 295 182 187Q235 119 290 174Q344 218 450 175" fill="none" stroke="var(--sk-next-ripple)" strokeWidth="3"/>
                <path d="M-30 330Q100 320 198 220Q248 160 302 214Q360 255 450 217" fill="none" stroke="var(--sk-next-foam)" strokeWidth="2" opacity=".6"/>
            </svg><span>01 / THE OCEAN IS YOUR BOARD</span></div>
        </section>
        {development && <section className="sk-next-home-tools" aria-label="Development tools">
            {[
                ['Customize', 'Create your surfer', 'Make your rider your own.'],
                ['Obstacle gallery', 'Explore the ocean', 'Get to know the obstacles.'],
                ['Animation studio', 'Behind the action', 'Explore the existing effects and poses.'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{target}</p><h2>{title}</h2><p>{copy}</p><Action tone="quiet" onClick={() => setDestination(target)}>Explore <span aria-hidden="true">→</span><span className="sk-next-sr"> {target}</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer"><span>Surf King · Play your way.</span><div className="sk-next-row"><Action tone="quiet" onClick={() => setDestination('Privacy Policy')}>Privacy</Action><Action tone="quiet" onClick={() => setDestination('Terms of Service')}>Terms</Action></div></footer>
    </main></Shell>
}
export default { title: 'Design Proposal/Surf King', parameters: { layout: 'fullscreen' } }
export const VisualDirection = { name: '01 - Visual direction', render: () => <Foundations/> }
export const ComponentLibrary = { name: '02 - Component library', render: () => <Components/> }
export const HomeScreen = { name: '03 - Public home', render: () => <Home/> }
export const DevelopmentHome = { name: '04 - Development home', render: () => <Home development/> }
