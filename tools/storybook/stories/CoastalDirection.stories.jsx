import React, { useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import R1Card from '../../../src/components/Board/R1Card'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import { MAX_NICKNAME, normalizeNickname } from '../../../src/auth/onlineProfile'
import './coastalDirection.css'
import BeachAmbient from './BeachAmbient'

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
function Shell({ children, onHome, heroBrand = false }) {
    const [theme, setTheme] = useState('light')
    const [paused, setPaused] = useState(false)
    return <div className="sk-next" data-theme={theme} data-beach={heroBrand ? '' : undefined} data-motion={paused ? 'paused' : 'running'}>{heroBrand && <BeachAmbient/>}<header className="sk-next-top">
        {!heroBrand && <Mark/>}<span className="sk-next-header-name">Surf King</span>
        <div className="sk-next-row sk-next-theme" role="group" aria-label="Color theme">
            <Action tone="secondary" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>☀ Light</Action>
            <Action tone="secondary" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>☾ Dark</Action>
        </div>
        {heroBrand && <Action tone="quiet" onClick={() => setPaused(value => !value)}>{paused ? 'Resume scenery' : 'Pause scenery'}</Action>}
        {onHome && <Action tone="quiet" onClick={onHome}>Back home</Action>}
    </header>{children}</div>
}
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
// Presentation-only scenario: no Auth adapter, credentials, network or room commands.
const guestLimit = 'Guests can resume only in this browser while their session is retained.'

function OnlineJourney({ initialIdentity = null }) {
    const [identity, setIdentity] = useState(initialIdentity)
    const [guestEntry, setGuestEntry] = useState(false)
    const [nickname, setNickname] = useState('')
    const [choice, setChoice] = useState('')
    const [editing, setEditing] = useState(false)
    const [avatar, setAvatar] = useState('default')
    const [showExit, setShowExit] = useState(false)
    function reset() {
        setIdentity(null)
        setGuestEntry(false)
        setNickname('')
        setChoice('')
        setEditing(false)
        setAvatar('default')
        setShowExit(false)
    }
    function editProfile() {
        setNickname(identity.nickname)
        setAvatar(identity.avatar)
        setEditing(true)
    }
    if (!identity) return <div className="sk-next-auth-inline" aria-label="Sign-in options">
        <Action tone="secondary" onClick={() => {
            // Illustrates the return from a successful verified OAuth callback with usable profile defaults.
            // Production must complete the real callback and profile save before enabling play.
            setIdentity({ nickname: 'Alex', guest: false, avatar: 'google' })
            setGuestEntry(false)
        }}><span className="sk-next-google-mark" aria-hidden="true">G</span>Sign in with Google</Action>
        {!guestEntry ? <Action onClick={() => setGuestEntry(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 14c3 0 3-4 6-4s3 4 6 4 3-4 6-4M3 19c3 0 3-4 6-4s3 4 6 4 3-4 6-4"/><path d="m9 5 3-2 3 2"/></svg>Continue as Guest<span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action> :
            <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                const name = normalizeNickname(nickname)
                if (name) { setIdentity({ nickname: name, guest: true, avatar: 'default' }); setGuestEntry(false) }
            }}>
                <label className="sk-next-field">Nickname<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)} placeholder="Your surfer name" /></label>
                <small>{guestLimit} Your nickname cannot recover a lost session.</small>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>Play as Guest</button>
                <Action tone="quiet" onClick={() => setGuestEntry(false)}>Cancel</Action>
            </form>}
    </div>
    return <div className="sk-next-auth-inline" aria-label="Online play">
        <div className="sk-next-profile-heading"><span className="sk-next-profile-avatar" aria-hidden="true">{identity.nickname.slice(0,1).toUpperCase()}</span><div><h2>Welcome, {identity.nickname}</h2><small>{identity.guest ? 'Guest' : 'Google account'}</small></div></div>
        {editing ? <form className="sk-next-auth-form" onSubmit={event => {
            event.preventDefault()
            const name = normalizeNickname(nickname)
            if (name) { setIdentity({ ...identity, nickname: name, avatar }); setEditing(false) }
        }}>
            <label className="sk-next-field">Nickname<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)}/></label>
            <fieldset className="sk-next-avatar-options"><legend>Avatar</legend>
                <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'default'} onChange={() => setAvatar('default')}/>Default</label>
                {!identity.guest && <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'google'} onChange={() => setAvatar('google')}/>Google photo</label>}
            </fieldset>
            <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>Save profile</button>
            <Action tone="quiet" onClick={() => setEditing(false)}>Cancel</Action>
        </form> : <>
            <div className="sk-next-play-options" role="group" aria-label="Online play options">
                {['Resume Game', 'Play with Friends', 'Play vs Bots'].map(title => <Action key={title} tone={title === 'Resume Game' && identity.hasMatch ? 'primary' : title === 'Play with Friends' && !identity.hasMatch ? 'primary' : 'secondary'} disabled={title === 'Resume Game' && !identity.hasMatch} aria-pressed={choice === title} onClick={() => setChoice(title)}><span className="sk-next-menu-icon" aria-hidden="true">{title === 'Resume Game' ? '↗' : title === 'Play with Friends' ? '✦' : '◈'}</span><span>{title}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>)}
                <Action disabled>Quick Play · Coming soon</Action>
            </div>
            <div className="sk-next-row sk-next-account-actions">
                <Action tone="quiet" onClick={editProfile}>Edit profile</Action>
                <Action tone="quiet" onClick={() => identity.guest ? setShowExit(true) : reset()}>Sign out</Action>
            </div>
            {showExit && <div className="sk-next-notice"><p>Signing out may permanently lose access to this Guest identity.</p><div className="sk-next-row"><Action tone="danger" onClick={reset}>Confirm sign out</Action><Action tone="quiet" onClick={() => setShowExit(false)}>Cancel</Action></div></div>}
        </>}
    </div>
}

// Original card art, composed as a decorative game scene rather than a new brand.
function OceanScene() {
    return <div className="sk-next-hero-art">
        <div className="sk-next-scene-sun" aria-hidden="true"/>
        <svg className="sk-next-scene-wave" viewBox="0 0 640 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <path d="M0 235C135 160 194 320 345 239S520 119 640 185V420H0Z" fill="var(--sk-next-scene-water)"/>
            <path d="M0 280C135 205 208 356 370 269S530 167 640 225" fill="none" stroke="var(--sk-next-scene-foam)" strokeWidth="3" opacity=".8"/>
            <path d="M0 330C145 270 215 385 370 321S530 225 640 280V420H0Z" fill="var(--sk-next-scene-deep)"/>
            <path d="M0 345C145 285 215 400 370 336S530 240 640 295" fill="none" stroke="var(--sk-next-scene-foam)" strokeWidth="2" opacity=".55"/>
        </svg>
        <div className="sk-next-scene-stack">
            <div className="sk-next-scene-card sk-next-scene-card--wave" aria-hidden="true"><img src={cardArt['Big wave']} alt="" draggable={false}/><span>Big wave</span></div>
            <div className="sk-next-scene-card sk-next-scene-card--hang" aria-hidden="true"><img src={cardArt['Hang loose']} alt="" draggable={false}/><span>Hang loose</span></div>
            <div className="sk-next-crest"><Mark/></div>
        </div>
    </div>
}

function Home({ development = false, initialIdentity = null }) {
    const [destination, setDestination] = useState('')
    if (destination) return <Shell onHome={() => setDestination('')}><main className="sk-next-content">
        <h1>{destination}</h1>
        
    </main></Shell>
    return <Shell heroBrand><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">The surfing board game</p>
                <h1>Find your<br/><em>next wave.</em></h1>
                <p className="sk-next-lead">Catch waves. Play your cards. Race to the beach.</p>
                <OnlineJourney initialIdentity={initialIdentity}/>
                {development && <Action tone="quiet" onClick={() => setDestination('Play local')}>Play local</Action>}
            </div>
            <OceanScene/>
        </section>
        {development && <section className="sk-next-home-tools" aria-label="Development tools">
            {[
                ['Customize', 'Create your surfer', 'Make your rider your own.'],
                ['Obstacle gallery', 'Explore the ocean', 'Get to know the obstacles.'],
                ['Animation studio', 'Behind the action', 'Explore the existing effects and poses.'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{target}</p><h2>{title}</h2><p>{copy}</p><Action tone="quiet" onClick={() => setDestination(target)}>Explore <span aria-hidden="true">→</span><span className="sk-next-sr"> {target}</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer">
            <nav aria-label="Legal information" className="sk-next-legal">
                <a href="/privacy/index.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
                <span aria-hidden="true">·</span>
                <a href="/terms/index.html" target="_blank" rel="noopener noreferrer">Terms of Service</a>
            </nav>
        </footer>
    </main></Shell>
}
export default { title: 'Design Proposal/Surf King', parameters: { layout: 'fullscreen' } }
export const VisualDirection = { name: '01 - Visual direction', render: () => <Foundations/> }
export const ComponentLibrary = { name: '02 - Component library', render: () => <Components/> }
const playerScreenDocs = { docs: { description: { story: 'Player-facing presentation only. Sign-in, profile and play selection use local scenario data. No provider, real room, match or account command is connected. Developer destinations are navigation-only pending redesign. Privacy and Terms link to the current repository documents, which remain drafts.' } } }
export const HomeScreen = { parameters: playerScreenDocs, name: '03 - Public home', render: () => <Home/> }
export const DevelopmentHome = { parameters: playerScreenDocs, name: '04 - Development home', render: () => <Home development/> }
export const OnlineIdentity = { parameters: playerScreenDocs, name: '05 - Online identity', render: () => <Home/> }
export const ReturningPlayer = { parameters: playerScreenDocs, name: '06 - Returning player', render: () => <Home initialIdentity={{ nickname: 'Alex', guest: false, avatar: 'google', hasMatch: true }}/> }
