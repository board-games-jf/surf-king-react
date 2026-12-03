import React, { useEffect, useState } from 'react'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import R1Card from '../../../src/components/Board/R1Card'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import { MAX_NICKNAME, normalizeNickname } from '../../../src/auth/onlineProfile'
import './coastalDirection.css'
import BeachAmbient from './BeachAmbient'
import { englishHomeText, homeText, initializeHomeLocale } from './homeLocale'
import LanguagePicker from './LanguagePicker'
import PrivateLobby from './PrivateLobby'
import { createLobbyScenario, applyLobbyScenario, sampleSetup } from './lobbyScenario'
import PlayerControllerPicker from '../../../src/pages/LocalPage/PlayerControllerPicker'
import { BOT_LEVELS, isBot } from '../../../src/game/bots/controllers'
import '../../../src/pages/LocalPage/MatchSetup.css'
import SunIcon from '@material-ui/icons/Brightness7'
import MoonIcon from '@material-ui/icons/Brightness2'
import PauseIcon from '@material-ui/icons/Pause'
import PlayIcon from '@material-ui/icons/PlayArrow'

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
function Action({ tone = 'primary', children, className = '', ...props }) {
    return <button type="button" className={['sk-next-action', 'sk-next-action--' + tone, className].filter(Boolean).join(' ')} {...props}>{children}</button>
}
function HeaderAction({ icon: Icon, label, compact = false, ...props }) {
    return <Action tone="secondary" className={'sk-next-header-action' + (compact ? ' sk-next-header-action--icon' : '')} aria-label={label} title={label} {...props}>
        <Icon aria-hidden="true" focusable="false" className="sk-next-header-icon"/>
        {!compact && <span className="sk-next-header-label">{label}</span>}
    </Action>
}
function Panel({ children, className = '' }) {
    return <section className={'sk-next-panel ' + className}>{children}</section>
}
function Seat({ color, number, children }) {
    return <div className="sk-next-seat"><span className="sk-next-seat-dot" style={{ backgroundColor: color }} aria-hidden="true"/><strong>Player {number}</strong>{children}</div>
}
function Shell({ children, onHome, heroBrand = false, t = englishHomeText, locale, onLocaleChange, changingLocale = false }) {
    const [theme, setTheme] = useState('light')
    const [paused, setPaused] = useState(false)
    return <div className="sk-next" lang={locale || "en"} data-theme={theme} data-beach={heroBrand ? '' : undefined} data-motion={paused ? 'paused' : 'running'}>{heroBrand && <BeachAmbient/>}<header className="sk-next-top">
        {!heroBrand && <Mark/>}<span className="sk-next-header-name">Surf King</span>
        <div className="sk-next-row sk-next-theme" role="group" aria-label={t("theme")}>
            <HeaderAction icon={SunIcon} label={t("light")} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}/>
            <HeaderAction icon={MoonIcon} label={t("dark")} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}/>
        </div>
        {onLocaleChange && <LanguagePicker locale={locale} onChange={onLocaleChange} disabled={changingLocale} label={t("language")}/>}
        {heroBrand && <HeaderAction compact icon={paused ? PlayIcon : PauseIcon} label={t(paused ? 'resumeScenery' : 'pause')} data-scenery-control={paused ? 'play' : 'pause'} onClick={() => setPaused(value => !value)}/>}
        {onHome && <Action tone="quiet" onClick={onHome}>{t('back')}</Action>}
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
// The same production controller picker and controller IDs are used in this review.
function OnlineMatchSetup({ t, onBack, onSubmit }) {
    const [numPlayers, setNumPlayers] = useState(4)
    const [controllers, setControllers] = useState(() => ['human', ...Array(6).fill('hard')])
    const participants = controllers.slice(0, numPlayers)
    const solo = participants.slice(1).every(isBot)
    return <section className="sk-next-match-setup" aria-label={t('newGame')}>
        <h2>{t('newGame')}</h2>
        <div className="sk-next-count">
            <strong>{t('playerCount')}</strong>
            <div className="sk-next-count-options" role="group" aria-label={t('playerCount')}>
                {[2, 3, 4, 5, 6, 7].map(count => <Action key={count} tone="secondary" aria-pressed={count === numPlayers} onClick={() => setNumPlayers(count)}>{count}</Action>)}
            </div>
        </div>
        <PlayerControllerPicker participants={participants} lockFirst text={t}
            popoverContainer={() => document.querySelector('.sk-next')}
            onPreset={preset => setControllers(previous => previous.map((level, id) => id === 0 ? 'human' : id >= numPlayers ? level : preset === 'human' ? 'human' : isBot(level) ? level : 'hard'))}
            onChange={(id, value) => {
                if (id === 0 || !['human', ...BOT_LEVELS].includes(value)) return
                setControllers(previous => previous.map((level, index) => index === id ? value : level))
            }}/>
        <Action onClick={() => onSubmit({ numPlayers, ruleset: 'adaptive', positions: 'random', controllers: participants })}>{t(solo ? 'startGame' : 'createRoom')}</Action>
        <Action tone="quiet" onClick={onBack}>{t('cancel')}</Action>
    </section>
}

// Presentation-only scenario: no Auth adapter, credentials, network or room commands.
function OnlineJourney({ initialIdentity = null, initialLobby, t, onGameAction }) {
    const [identity, setIdentity] = useState(initialIdentity)
    const [guestEntry, setGuestEntry] = useState(false)
    const [nickname, setNickname] = useState('')
    const [choice, setChoice] = useState(initialLobby ? 'lobby' : '')
    const [invite, setInvite] = useState('')
    const [submitted, setSubmitted] = useState(initialLobby ? { action: 'create', setup: sampleSetup } : null)
    const [lobby, setLobby] = useState(() => initialLobby ? createLobbyScenario({ scenario: initialLobby, nickname: initialLobby === 'member' ? 'Alex' : initialIdentity?.nickname }) : null)
    const [editing, setEditing] = useState(false)
    const [avatar, setAvatar] = useState('default')
    const [showExit, setShowExit] = useState(false)
    function reset() {
        setIdentity(null)
        setGuestEntry(false)
        setNickname('')
        setChoice('')
        setInvite('')
        setSubmitted(null)
        setLobby(null)
        setEditing(false)
        setAvatar('default')
        setShowExit(false)
    }
    function editProfile() {
        setNickname(identity.nickname)
        setAvatar(identity.avatar)
        setEditing(true)
    }
    if (!identity) return <div className="sk-next-auth-inline" aria-label={t("signin")}>
        <Action tone="secondary" onClick={() => {
            // Illustrates the return from a successful verified OAuth callback with usable profile defaults.
            // Production must complete the real callback and profile save before enabling play.
            setIdentity({ nickname: 'Alex', guest: false, avatar: 'google' })
            setGuestEntry(false)
        }}><span className="sk-next-google-mark" aria-hidden="true">G</span>{t("google")}</Action>
        {!guestEntry ? <Action onClick={() => setGuestEntry(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 14c3 0 3-4 6-4s3 4 6 4 3-4 6-4M3 19c3 0 3-4 6-4s3 4 6 4 3-4 6-4"/><path d="m9 5 3-2 3 2"/></svg>{t("guest")}<span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action> :
            <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                const name = normalizeNickname(nickname)
                if (name) { setIdentity({ nickname: name, guest: true, avatar: 'default' }); setGuestEntry(false) }
            }}>
                <label className="sk-next-field">{t("nickname")}<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)} placeholder={t("placeholder")} /></label>
                <small>{t("guestLimit")}</small>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>{t("playGuest")}</button>
                <Action tone="quiet" onClick={() => setGuestEntry(false)}>{t("cancel")}</Action>
            </form>}
    </div>
    return <div className="sk-next-auth-inline" aria-label={t("online")} data-game-action={submitted?.action}>
        <div className="sk-next-profile-heading"><span className="sk-next-profile-avatar" aria-hidden="true">{identity.nickname.slice(0,1).toUpperCase()}</span><div><h2>{t("welcome", { name: identity.nickname })}</h2><small>{t(identity.guest ? 'guestAccount' : 'googleAccount')}</small></div></div>
        {editing ? <form className="sk-next-auth-form" onSubmit={event => {
            event.preventDefault()
            const name = normalizeNickname(nickname)
            if (name) { setIdentity({ ...identity, nickname: name, avatar }); setEditing(false) }
        }}>
            <label className="sk-next-field">{t("nickname")}<input maxLength={MAX_NICKNAME} value={nickname} onChange={event => setNickname(event.target.value)}/></label>
            <fieldset className="sk-next-avatar-options"><legend>{t("avatar")}</legend>
                <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'default'} onChange={() => setAvatar('default')}/>{t("defaultAvatar")}</label>
                {!identity.guest && <label><input type="radio" name="sk-preview-avatar" checked={avatar === 'google'} onChange={() => setAvatar('google')}/>{t("googlePhoto")}</label>}
            </fieldset>
            <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!normalizeNickname(nickname)}>{t("save")}</button>
            <Action tone="quiet" onClick={() => setEditing(false)}>{t("cancel")}</Action>
        </form> : <>
            {choice === 'play' ? <OnlineMatchSetup t={t} onBack={() => setChoice('')} onSubmit={setup => {
                const action = setup.controllers.slice(1).every(isBot) ? 'createSolo' : 'create'
                setSubmitted({ action, setup })
                onGameAction?.({ action, setup })
                if (action === 'create') { setLobby(createLobbyScenario({ setup, nickname: identity.nickname })); setChoice('lobby') }
            }}/> : choice === 'join' ? <form className="sk-next-auth-form" onSubmit={event => {
                event.preventDefault()
                if (invite.trim()) { setSubmitted({ action: 'join' }); onGameAction?.({ action: 'join', invite: invite.trim() }) }
            }}>
                <label className="sk-next-field">{t('invite')}<input value={invite} maxLength={400} onChange={event => setInvite(event.target.value)}/></label>
                <button className="sk-next-action sk-next-action--primary" type="submit" disabled={!invite.trim()}>{t('join')}</button>
                <Action tone="quiet" onClick={() => setChoice('')}>{t('cancel')}</Action>
            </form> : choice === 'lobby' && lobby ? <PrivateLobby room={lobby.room} invite={lobby.invite} connected={lobby.connected} t={t} Action={Action} onCommand={command => {
                onGameAction?.(command)
                if (command.action === 'leave') { setLobby(null); setSubmitted(null); setChoice('') }
                else if (command.action === 'startMatch') setSubmitted(previous => ({ ...previous, action: 'startMatch' }))
                else setLobby(previous => applyLobbyScenario(previous, command))
            }}/> : <div className="sk-next-play-options" role="group" aria-label={t("playOptions")}>
                {identity.hasMatch && <Action aria-pressed={choice === 'resume'} onClick={() => { setChoice('resume'); onGameAction?.({ action: 'resume' }) }}><span>{t('resume')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>}
                <Action tone={identity.hasMatch ? 'secondary' : 'primary'} onClick={() => { setSubmitted(null); setChoice('play') }}><PlayIcon aria-hidden="true"/><span>{t('play')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
                <Action tone="secondary" onClick={() => { setSubmitted(null); setChoice('join') }}><span>{t('joinGame')}</span><span className="sk-next-menu-arrow" aria-hidden="true">→</span></Action>
                <Action disabled>{t("quick")}</Action>
            </div>}
            {choice !== 'lobby' && <div className="sk-next-row sk-next-account-actions">
                <Action tone="quiet" onClick={editProfile}>{t("edit")}</Action>
                <Action tone="quiet" onClick={() => identity.guest ? setShowExit(true) : reset()}>{t("signout")}</Action>
            </div>}
            {showExit && <div className="sk-next-notice"><p>{t("guestExit")}</p><div className="sk-next-row"><Action tone="danger" onClick={reset}>{t("confirmExit")}</Action><Action tone="quiet" onClick={() => setShowExit(false)}>{t("cancel")}</Action></div></div>}
        </>}
    </div>
}

// Original card art, composed as a decorative game scene rather than a new brand.
function OceanScene({ t }) {
    return <div className="sk-next-hero-art">
        <div className="sk-next-scene-sun" aria-hidden="true"/>
        <svg className="sk-next-scene-wave" viewBox="0 0 640 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <path d="M0 235C135 160 194 320 345 239S520 119 640 185V420H0Z" fill="var(--sk-next-scene-water)"/>
            <path d="M0 280C135 205 208 356 370 269S530 167 640 225" fill="none" stroke="var(--sk-next-scene-foam)" strokeWidth="3" opacity=".8"/>
            <path d="M0 330C145 270 215 385 370 321S530 225 640 280V420H0Z" fill="var(--sk-next-scene-deep)"/>
            <path d="M0 345C145 285 215 400 370 336S530 240 640 295" fill="none" stroke="var(--sk-next-scene-foam)" strokeWidth="2" opacity=".55"/>
        </svg>
        <div className="sk-next-scene-stack">
            <div className="sk-next-scene-card sk-next-scene-card--wave" aria-hidden="true"><img src={cardArt['Big wave']} alt="" draggable={false}/><span>{t("wave")}</span></div>
            <div className="sk-next-scene-card sk-next-scene-card--hang" aria-hidden="true"><img src={cardArt['Hang loose']} alt="" draggable={false}/><span>{t("hang")}</span></div>
            <div className="sk-next-crest"><Mark/></div>
        </div>
    </div>
}

function Home({ development = false, initialIdentity = null, initialLobby, onGameAction }) {
    const [destination, setDestination] = useState('')
    const [locale, setLocale] = useState('en')
    const [ready, setReady] = useState(false)
    const [changingLocale, setChangingLocale] = useState(false)
    useEffect(() => {
        let active = true
        initializeHomeLocale('en').then(() => { if (active) setReady(true) })
        return () => { active = false }
    }, [])
    async function changeLocale(next) {
        setChangingLocale(true)
        try {
            await initializeHomeLocale(next)
            setLocale(next)
        } finally { setChangingLocale(false) }
    }
    const t = ready ? homeText : englishHomeText
    const languageProps = { t, locale, onLocaleChange: changeLocale, changingLocale: !ready || changingLocale }
    if (!ready) return null
    if (destination) return <Shell {...languageProps} onHome={() => setDestination('')}><main className="sk-next-content">
        <h1>{t(destination)}</h1>
        
    </main></Shell>
    return <Shell {...languageProps} heroBrand><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">{t("eyebrow")}</p>
                <h1>{t("headlineStart")}<br/><em>{t("headlineEnd")}</em></h1>
                <p className="sk-next-lead">{t("lead")}</p>
                <OnlineJourney initialIdentity={initialIdentity} initialLobby={initialLobby} t={t} onGameAction={onGameAction}/>
                {development && <Action tone="quiet" onClick={() => setDestination('local')}>{t('local')}</Action>}
            </div>
            <OceanScene t={t}/>
        </section>
        {development && <section className="sk-next-home-tools" aria-label={t("devTools")}>
            {[
                ['customize', 'createSurfer', 'surferCopy'],
                ['obstacles', 'exploreOcean', 'obstacleCopy'],
                ['studio', 'behind', 'studioCopy'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{t(target)}</p><h2>{t(title)}</h2><p>{t(copy)}</p><Action tone="quiet" aria-label={t("explore", { target: t(target) })} onClick={() => setDestination(target)}>{t("exploreLabel")} <span aria-hidden="true">→</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer">
            <nav aria-label={t("legal")} className="sk-next-legal">
                <a href="/privacy/index.html" target="_blank" rel="noopener noreferrer">{t("privacy")}</a>
                <span aria-hidden="true">·</span>
                <a href="/terms/index.html" target="_blank" rel="noopener noreferrer">{t("terms")}</a>
            </nav>
        </footer>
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
