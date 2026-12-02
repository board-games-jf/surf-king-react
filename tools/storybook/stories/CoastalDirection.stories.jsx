import React, { useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import R1Card from '../../../src/components/Board/R1Card'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import { MAX_NICKNAME, normalizeNickname } from '../../../src/auth/onlineProfile'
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
function Shell({ children, onHome, heroBrand = false }) {
    const [theme, setTheme] = useState('light')
    return <div className="sk-next" data-theme={theme}><header className="sk-next-top">
        {!heroBrand && <Mark/>}<span className="sk-next-header-name">Surf King</span><span className="sk-next-review-label">Design candidate · Storybook</span>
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
const guestLimit = 'Guests can resume only while this browser retains their session. A nickname cannot recover a lost session.'

function OnlineJourney() {
    const [stage, setStage] = useState('options')
    const [nickname, setNickname] = useState('')
    const [guest, setGuest] = useState(false)
    const [saved, setSaved] = useState(false)
    const [choice, setChoice] = useState('')
    const [avatar, setAvatar] = useState('default')
    const [showExit, setShowExit] = useState(false)
    function reset() {
        setStage('options')
        setNickname('')
        setGuest(false)
        setSaved(false)
        setChoice('')
        setAvatar('default')
        setShowExit(false)
    }
    function previewProfile(isGuest) {
        setGuest(isGuest)
        if (!isGuest) {
            setNickname('Alex')
            setAvatar('google')
        }
        setSaved(isGuest)
        setStage('profile')
    }
    return <div className="sk-next-auth-grid">
        <Panel className="sk-next-auth-panel">
            {stage === 'options' && <>
                <p className="sk-next-eyebrow">Welcome to Surf King</p>
                <h2>Choose how to sign in</h2>
                <p className="sk-next-lead">Pick up where you left off, or start a new adventure.</p>
                <Action tone="secondary" onClick={() => setStage('google')}>
                    Sign in with Google
                </Action>
                <div className="sk-next-auth-divider"><span>or</span></div>
                <Action onClick={() => setStage('guest')}>Continue as Guest</Action>
                <small>Google lets you resume your match on another device.</small>
            </>}
            {stage === 'google' && <>
                <h2>Google sign-in</h2>
                <p role="status">In the game, you continue through Google. No provider is connected to this story.</p>
                <Action onClick={() => previewProfile(false)}>Preview Google profile</Action>
                <Action tone="quiet" onClick={reset}>Cancel sign-in</Action>
            </>}
            {stage === 'guest' && <>
                <h2>Choose your nickname</h2>
                <form className="sk-next-auth-form" onSubmit={event => {
                    event.preventDefault()
                    if (normalizeNickname(nickname)) { setNickname(normalizeNickname(nickname)); previewProfile(true) }
                }}>
                    <label className="sk-next-field">Nickname<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)} placeholder="Your surfer name" /></label>
                    <p className="sk-next-notice">{guestLimit}</p>
                    <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>Play as Guest</button>
                </form>
                <Action tone="quiet" onClick={reset}>Back to sign-in options</Action>
            </>}
            {stage === 'profile' && <>
                <div className="sk-next-profile-heading"><span className="sk-next-profile-avatar" aria-hidden="true">{nickname.trim().slice(0,1).toUpperCase() || 'S'}</span><div><h2>{guest ? 'Guest profile' : 'Your profile'}</h2><small>{guest ? 'Guest preview' : 'Google profile preview'}</small></div></div>
                <form className="sk-next-auth-form" onSubmit={event => {
                    event.preventDefault()
                    if (normalizeNickname(nickname)) { setNickname(normalizeNickname(nickname)); setSaved(true) }
                }}>
                    <label className="sk-next-field">Nickname<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => { setNickname(event.target.value); setSaved(false); setChoice('') }}/></label>
                    <fieldset className="sk-next-avatar-options"><legend>Avatar</legend>
                        <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'default'} onChange={() => { setAvatar('default'); setSaved(false) }}/>Default</label>
                        {!guest && <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'google'} onChange={() => { setAvatar('google'); setSaved(false) }}/>Google photo (fixture)</label>}
                    </fieldset>
                    <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname) || saved}>Save profile</button>
                </form>
                {saved && <><h2>Choose how to play</h2>
                    <div className="sk-next-play-options" role="group" aria-label="Online play options">
                        {['Play with Friends', 'Play vs Bots', 'Resume Game'].map(title => <Action key={title} tone="secondary" aria-pressed={choice === title} onClick={() => setChoice(title)}>{title}</Action>)}
                        <Action disabled>Quick Play · Coming soon</Action>
                    </div>
                    {choice && <p role="status" className="sk-next-notice">{choice} · Preview only. No room or match was opened.</p>}
                </>}
                {guest && <small>{guestLimit}</small>}
                {showExit ? <div className="sk-next-notice"><p>Leaving a Guest session may permanently lose access to that identity.</p><div className="sk-next-row"><Action tone="danger" onClick={reset}>Confirm sign out</Action><Action tone="quiet" onClick={() => setShowExit(false)}>Cancel</Action></div></div> : <Action tone="quiet" onClick={() => guest ? setShowExit(true) : reset()}>Sign out</Action>}
            </>}
        </Panel>
        <Panel className="sk-next-auth-context"><h2>Your account</h2><p>Choose the nickname and avatar other players will see.</p><p>Google supports cross-device recovery with the same account. Guest recovery is limited to the retained browser session.</p><small>Storybook scenario only. No real identity is created or verified. Hosted Guest-to-Google linking is not offered before provider validation.</small></Panel>
    </div>
}

function Home({ development = false }) {
    const [destination, setDestination] = useState('')
    if (destination) return <Shell onHome={() => setDestination('')}><main className="sk-next-content">
        <p className="sk-next-eyebrow">Navigation preview</p><h1>{destination}</h1>
        <p className="sk-next-lead">Design review only. No account, room, match or production navigation is created.</p>
        {destination === 'Play online' && <OnlineJourney/>}
        <Action onClick={() => setDestination('')}>Return to home</Action>
    </main></Shell>
    return <Shell heroBrand><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">The surfing board game</p>
                <h1>Find your<br/><em>next wave.</em></h1>
                <p className="sk-next-lead">A board game inspired by the ocean. Ride the waves, play with friends and find your way to the beach.</p>
                <div className="sk-next-row"><Action onClick={() => setDestination('Play online')}>Play online <span aria-hidden="true">→</span></Action>{development && <Action tone="secondary" onClick={() => setDestination('Play local')}>Play local</Action>}</div>
                <small>{development ? 'Development only · local play needs no account.' : 'Invite friends or challenge online bots.'}</small>
            </div>
            <div className="sk-next-hero-art"><div className="sk-next-crest"><Mark/></div><span className="sk-next-art-caption">Ocean energy. Island spirit.</span></div>
        </section>
        {development && <section className="sk-next-home-tools" aria-label="Development tools">
            {[
                ['Customize', 'Create your surfer', 'Make your rider your own.'],
                ['Obstacle gallery', 'Explore the ocean', 'Get to know the obstacles.'],
                ['Animation studio', 'Behind the action', 'Explore the existing effects and poses.'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{target}</p><h2>{title}</h2><p>{copy}</p><Action tone="quiet" onClick={() => setDestination(target)}>Explore <span aria-hidden="true">→</span><span className="sk-next-sr"> {target}</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer"><span>Surf King</span><div className="sk-next-row"><Action tone="quiet" onClick={() => setDestination('Privacy Policy')}>Privacy</Action><Action tone="quiet" onClick={() => setDestination('Terms of Service')}>Terms</Action></div></footer>
    </main></Shell>
}
export default { title: 'Design Proposal/Surf King', parameters: { layout: 'fullscreen' } }
export const VisualDirection = { name: '01 - Visual direction', render: () => <Foundations/> }
export const ComponentLibrary = { name: '02 - Component library', render: () => <Components/> }
export const HomeScreen = { name: '03 - Public home', render: () => <Home/> }
export const DevelopmentHome = { name: '04 - Development home', render: () => <Home development/> }
export const OnlineIdentity = { name: '05 - Online identity', render: () => <Shell><main className="sk-next-content"><h1>Play online</h1><OnlineJourney/></main></Shell> }
