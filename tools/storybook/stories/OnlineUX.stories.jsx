import React, { useState } from 'react'
import TextField from '@mui/material/TextField'
import { Fab } from '../../../src/components/Fab'
import IconBot from '../../../src/components/Icons/Bot'
import IconPeople from '../../../src/components/Icons/People'
import IconOnline from '../../../src/components/Icons/Online'
import { BOT_LEVELS, botLabel } from '../../../src/game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import MatchSetup from '../../../src/pages/LocalPage/MatchSetup'
import { adaptiveMatchInfo } from '../../../src/game/r1/matchSetup'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import '../../../src/pages/LocalPage/MatchSetup.css'

// Storybook-only presentation samples. No identity, room, match or transport contract.
// Disabled buttons stand for unavailable service actions, never simulated success.
const previewNote = 'Storybook preview · No online service is connected.'
const guestLimit = 'Guests can resume only while their original browser session is retained. A nickname cannot recover a lost session.'

function Shell({ title, children, context, onBack }) {
    return <main className="sk-match-setup">
        <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>
        <header className="sk-setup-brand"><img src={cardBack} alt="Surf King" className="sk-setup-logo"/><h1>{title}</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Online preview">{children}</section>
            <section className="sk-setup-panel sk-setup-summary" aria-label="What to expect">{context}</section>
        </div>
        <footer className="sk-setup-footer">
            <div><strong>Design review only</strong><small>{previewNote}</small></div>
            {onBack && <Fab size="medium" variant="extended" onClick={onBack}>Back</Fab>}
        </footer>
    </main>
}

function Choices({ children, label }) {
    return <div className="sk-setup-positions" role="group" aria-label={label}>{children}</div>
}

function Choice({ title, detail, Icon, onClick, disabled = false, comingSoon = false }) {
    return <button type="button" disabled={disabled} onClick={onClick} style={disabled ? { opacity: .6, cursor: 'not-allowed' } : undefined}>
        <strong>{Icon && <Icon aria-hidden="true"/>}{title}{comingSoon && <small>Coming Soon</small>}</strong>
        <span>{detail}</span>
    </button>
}

function ServiceAction({ children }) {
    return <Fab variant="extended" size="medium" disabled>{children}</Fab>
}

function Login({ onGuest }) {
    return <Shell title="Play Online" context={<>
        <h2>Your identity</h2>
        <div className="sk-setup-summary-title"><strong>Keep your seat</strong><span>Identity, not nickname, owns a seat.</span></div>
        <p>Sign in with the same Google account to resume on another device.</p><p>{guestLimit}</p>
        <p>Local play does not require an account.</p>
    </>}>
        <h2>Choose how to sign in</h2>
        <Choices label="Sign-in options">
            <Choice title="Sign in with Google" detail="Resume on another device with the same account." disabled/>
            <Choice title="Continue as Guest" detail="Choose a nickname and use this browser." onClick={onGuest}/>
        </Choices>
    </Shell>
}

function Guest({ onBack }) {
    const [nickname, setNickname] = useState('')
    return <Shell title="Guest" onBack={onBack} context={<>
        <h2>Before you play</h2>
        <div className="sk-edition-notice"><strong>Keep this browser session</strong><p>{guestLimit}</p></div>
        <p>Linking a guest to Google is not available in this preview; account linking must be verified before it is offered.</p>
    </>}>
        <h2>Choose your nickname</h2>
        <TextField fullWidth size="small" label="Nickname" value={nickname} onChange={event => setNickname(event.target.value)} helperText="Display name only — not a recovery credential."/>
        <p>Nickname availability will require server validation.</p>
        <ServiceAction>Play as Guest</ServiceAction>
    </Shell>
}

function Entry({ onNavigate, identity, hasMatches }) {
    return <Shell title="Play Online" context={<>
        <h2>Private play</h2>
        <div className="sk-setup-summary-title"><strong>{identity === 'guest' ? 'Guest preview' : 'Google identity preview'}</strong><span>Illustrative identity state, not signed in.</span></div>
        <p>Friends can join by invitation only. No public room list.</p>
        <p>{identity === 'guest' ? guestLimit : 'Use the same Google identity to recover your authorized seat on another device.'}</p>
    </>}>
        <h2>Choose how to play</h2>
        <Choices label="Online play options">
            <Choice title="Play with Friends" detail="Create or join a private room." Icon={IconPeople} onClick={() => onNavigate('friends')}/>
            <Choice title="Play vs Bots" detail="Play privately with Easy, Medium or Hard bots." Icon={IconBot} onClick={() => onNavigate('bots')}/>
            <Choice title="Resume Game" detail={hasMatches ? 'View authorized unfinished matches.' : 'No unfinished matches.'} disabled={!hasMatches} onClick={() => onNavigate('resume')}/>
            <Choice title="Quick Play" detail="Automatic matchmaking is not part of this alpha." Icon={IconOnline} disabled comingSoon/>
        </Choices>
    </Shell>
}

function Friends({ onBack, onSetup }) {
    return <Shell title="Play with Friends" onBack={onBack} context={<>
        <h2>Invite only</h2>
        <div className="sk-setup-summary-title"><strong>Private room</strong><span>Invisible to unrelated players.</span></div>
        <p>An invitation lets a player request to join; it does not recover an existing seat.</p>
    </>}>
        <h2>Private play</h2>
        <Choices label="Private room entry">
            <Choice title="Create private room" detail="Invite friends and configure bots as host." disabled/>
            <Choice title="Join private room" detail="Use an invitation from a friend." disabled/>
        </Choices>
        <p>Room commands require the future authenticated room service.</p>
        <TextField fullWidth size="small" label="Invitation" placeholder="Invitation from a friend" disabled/>
        <p>Never use a real invitation in this preview.</p>
        <Fab variant="extended" size="medium" onClick={onSetup}>Preview match setup</Fab>
    </Shell>
}

function BotDifficulty({ label, value, onChange }) {
    return <TextField select fullWidth size="small" label={label} value={value}
        onChange={event => onChange(event.target.value)} SelectProps={{ native: true }}>
        {BOT_LEVELS.map(level => <option key={level} value={level}>{botLabel(level)}</option>)}
    </TextField>
}

function Seat({ index, name, detail }) {
    return <div className="sk-controller-seat" style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[index] }}>
        <span className="sk-controller-number" aria-hidden="true">{index + 1}</span>
        <div><strong>{name}</strong><br/><small>{detail}</small></div>
    </div>
}

function Lobby({ role, onBack, setup, onEdit }) {
    const [difficulty, setDifficulty] = useState('easy')
    const host = role === 'host'
    const displayedSetup = setup ?? { ruleset: 'adaptive', numPlayers: 4, positions: 'random' }
    const format = displayedSetup.ruleset === 'adaptive' ? 'Dynamic Board · ' + adaptiveMatchInfo(displayedSetup.numPlayers).format : displayedSetup.ruleset === 'R1' ? 'Fixed Board' : 'Classic'
    const starts = displayedSetup.ruleset === 'legacy' ? 'Fixed starts' : displayedSetup.positions === 'draft' ? 'Strategic Draft' : 'Random'
    return <Shell title="Private Lobby" onBack={onBack} context={<>
        <h2>Room information</h2>
        <div className="sk-setup-summary-title"><strong>Invite only</strong><span>Illustrative room — no real invite or room ID.</span></div>
        <div className="sk-setup-summary-title" role="group" aria-label="Selected match setup"><strong>{format}</strong><span>{displayedSetup.numPlayers} players · {starts}</span></div>
        <p>{host ? 'Only the host can configure bots and start a valid match.' : 'Only the host can configure bots or start the match.'}</p>
        <p>When a host explicitly leaves, administration passes only to another human, never a bot. Exact succession policy is not implemented.</p>
        {host && <ServiceAction>Share invitation</ServiceAction>}
    </>}>
        <h2>{role === 'successor' ? 'Host changed' : host ? 'You are the host' : 'You are a member'}</h2>
        {role === 'successor' && <p role="status">Illustrative state: the previous host left and another human is now the host.</p>}
        <div className="sk-setup-controller-grid" aria-label="Lobby participants" role="group">
            {setup ? setup.controllers.map((value, index) => <Seat key={index} index={index} name={index === 0 ? 'You' : value === 'human' ? 'Open seat' : botLabel(value)} detail={index === 0 ? 'Human · Host' : value === 'human' ? 'Reserved for invited friend' : 'Bot'}/>) : <>
            <Seat index={0} name="You" detail={host ? 'Human · Host' : 'Human · Member'}/>
            <Seat index={1} name="Kai" detail={host ? 'Human · Member' : 'Human · Host'}/>
            <Seat index={2} name={botLabel(difficulty)} detail="Bot"/>
            <Seat index={3} name="Open seat" detail="Not occupied"/>
            </>}
        </div>
        {host ? <>
            <h2>Bot configuration</h2>
            {setup ? <Fab variant="extended" size="medium" onClick={onEdit}>Edit match setup</Fab> : <>
                <BotDifficulty label="Bot difficulty" value={difficulty} onChange={setDifficulty}/>
                <p><ServiceAction>Add bot</ServiceAction> <ServiceAction>Remove bot</ServiceAction></p>
            </>}
            <ServiceAction>Start match</ServiceAction>
        </> : <p role="status">Waiting for the host to start.</p>}
        <p><ServiceAction>Leave room</ServiceAction></p>
    </Shell>
}

function Resume({ identity, count, onBack }) {
    return <Shell title="Resume Game" onBack={onBack} context={<>
        <h2>Recover your seat</h2>
        <div className="sk-setup-summary-title"><strong>Same match, same seat</strong><span>No manual rejoin after an accidental exit.</span></div>
        <p>{identity === 'guest' ? guestLimit : 'Sign in with the same Google account to discover your authorized unfinished matches on another device.'}</p>
        <p>Returning to a sole unfinished match should resume automatically when there is no competing navigation intent.</p>
    </>}>
        <h2>Unfinished matches</h2>
        <p>Illustrative authorized matches only. No live match data.</p>
        {count === 0 ? <p role="status">No unfinished matches.</p> : <Choices label="Resume options">
            <Choice title="Dynamic Board · Competition" detail="Example private match · Your reserved seat" disabled/>
            {count > 1 && <Choice title="Classic" detail="Example private match · Your reserved seat" disabled/>}
        </Choices>}
    </Shell>
}

function Reconnect({ identity, status, onBack }) {
    const expired = status === 'expired'
    const lost = status === 'guest-lost'
    const heading = lost ? 'Guest session unavailable' : expired ? 'Sign in again' : 'Reconnecting…'
    return <Shell title="Connection" onBack={onBack} context={<>
        <h2>Match recovery</h2>
        <div className="sk-setup-summary-title"><strong>Same authorized seat</strong><span>Only the latest committed view is authoritative.</span></div>
        <p>Refresh and temporary network loss do not mean leaving a match.</p>
        <p>{identity === 'guest' ? guestLimit : 'Use the same Google identity to restore access.'}</p>
    </>}>
        <h2 role="status">{heading}</h2>
        <p>{lost ? 'This guest cannot recover the seat by nickname or room invitation.' : expired ? 'Your session needs reauthentication before the match can resume.' : 'The last received view is stale. Actions stay disabled until a current authorized view is restored.'}</p>
        {!lost && <ServiceAction>{expired ? 'Sign in with Google' : 'Retry connection'}</ServiceAction>}
        <p><ServiceAction>Play turn</ServiceAction></p>
    </Shell>
}

// Navigation changes only the preview panel; it never creates an identity or room.
function Preview({ screen, identity, count, role, status }) {
    const [current, setCurrent] = useState(screen)
    const [setup, setSetup] = useState(null)
    const back = () => setCurrent('entry')
    if (current === 'login') return <Login onGuest={() => setCurrent('guest')}/>
    if (current === 'guest') return <Guest onBack={() => setCurrent('login')}/>
    if (current === 'friends') return <Friends onBack={back} onSetup={() => setCurrent('friends-setup')}/>
    if (current === 'friends-setup') return <MatchSetup participantMode="friends" preview initialSetup={setup} onBack={() => setCurrent('friends')} onPlay={value => { setSetup(value); setCurrent('lobby') }}/>
    if (current === 'bots') return <MatchSetup participantMode="bots" preview onBack={back}/>
    if (current === 'lobby') return <Lobby role={role} setup={setup} onBack={back} onEdit={() => setCurrent('friends-setup')}/>
    if (current === 'resume') return <Resume identity={identity} count={count} onBack={back}/>
    if (current === 'reconnect') return <Reconnect identity={identity} status={status} onBack={back}/>
    return <Entry identity={identity} hasMatches={count > 0} onNavigate={setCurrent}/>
}

export default {
    title: 'Online/UX Preview',
    component: Preview,
    render: args => <Preview key={JSON.stringify(args)} {...args}/>,
    args: { screen: 'entry', identity: 'google', count: 2, role: 'host', status: 'reconnecting' },
    argTypes: {
        screen: { control: false },
        identity: { control: false }, count: { control: false }, role: { control: false }, status: { control: false },
    },
    parameters: { docs: { description: { component: 'Presentation-only prototypes for #140. Real MatchSetup artwork/CSS, existing icons, Fab, MUI fields and bot labels. No server, provider, credentials, actual matches or authorization contract.' } } },
}

export const GoogleAndGuest = { name: 'Google and Guest', args: { screen: 'login' } }
export const GuestNickname = { name: 'Guest nickname', args: { screen: 'guest' } }
export const PlayOnline = { name: 'Play Online' }
export const NoMatches = { name: 'Play Online / no matches', args: { count: 0 } }
export const PlayWithFriends = { name: 'Play with Friends', args: { screen: 'friends' } }
export const FriendsMatchSetup = { name: 'Friends match setup', args: { screen: 'friends-setup' } }
export const PlayVsBots = { name: 'Play vs Bots', args: { screen: 'bots' } }
export const LobbyHost = { name: 'Private lobby / host', args: { screen: 'lobby' } }
export const LobbyMember = { name: 'Private lobby / member', args: { screen: 'lobby', role: 'member' } }
export const HostChanged = { name: 'Private lobby / host changed', args: { screen: 'lobby', role: 'successor' } }
export const ResumeMultiple = { name: 'Resume Game / multiple matches', args: { screen: 'resume' } }
export const ResumeEmpty = { name: 'Resume Game / no matches', args: { screen: 'resume', count: 0 } }
export const ResumeGuest = { name: 'Resume Game / Guest', args: { screen: 'resume', identity: 'guest', count: 1 } }
export const Reconnecting = { name: 'Reconnecting', args: { screen: 'reconnect' } }
export const Reauthentication = { name: 'Reauthentication', args: { screen: 'reconnect', status: 'expired' } }
export const GuestSessionLost = { name: 'Guest session unavailable', args: { screen: 'reconnect', identity: 'guest', status: 'guest-lost' } }
