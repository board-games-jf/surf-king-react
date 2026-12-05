import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { startRoomPolling } from './roomPolling'
import MatchSetup from '../LocalPage/MatchSetup'
import HomePage from '../HomePage'
import OnlineMatchSetup from '../../components/CoastalHome/OnlineMatchSetup'
import { JoinForm } from '../../components/CoastalHome/CoastalProfile'
import { Notice } from '../../components/Board/CoastalPrimitives'
import { isBot } from '../../game/bots/controllers'
import { BOT_LEVELS, botLabel } from '../../game/bots/controllers'
import { Fab } from '../../components/Fab'
import { createOnlineSession } from '../../components/MatchSession/createOnlineSession'
import SessionLiveBoard from '../../components/MatchSession/SessionLiveBoard'
import { AppMatchSurface } from '../../components/Board/CoastalMatchSurface'

const errors = {
    ROOM_NOT_FOUND: 'This invitation or room is unavailable. Ask the host for a new invite.',
    ROOM_FULL: 'All human seats are occupied.',
    ALREADY_IN_ROOM: 'Leave your current room before joining another.',
    NICKNAME_IN_USE: 'This nickname is already used in the room. Edit your profile and try again.',
    INVALID_NICKNAME: 'Save a valid nickname in your profile first.',
    STALE_REVISION: 'The room changed. Refresh its state and try again.',
    FORBIDDEN: 'This action is not available to your account.',
    UNAUTHENTICATED: 'Your identity could not be verified. Return to your profile.',
    RATE_LIMITED: 'Too many requests. Try again shortly.',
    TEMPORARY_UNAVAILABLE: 'Connection to the private room is unavailable.',
    NOT_READY: 'Every human seat must be occupied and ready before starting.',
    MATCH_UNAVAILABLE: 'This match action is not available in the current preview.',
    INVALID_ACTION: 'This action is unavailable.',
    COMMAND_CONFLICT: 'This command has already been used with a different choice.',
}

function readInvite(value) {
    const input = value.trim()
    if (/^[A-Za-z0-9_-]{43}$/.test(input)) return input
    try {
        const url = new URL(input)
        if (url.origin !== window.location.origin || !url.hash.startsWith('#/online?')) return ''
        const code = new URLSearchParams(url.hash.slice('#/online?'.length)).get('invite')
        return /^[A-Za-z0-9_-]{43}$/.test(code || '') ? code : ''
    } catch { return '' }
}

// The existing shared session consumes only the server's scoped match view.
function LivePrivateMatch({ match, controllers, connected, submit, onLeave, resultError, history, onPlayAgain, playAgainLabel }) {
    const current = useMemo(() => ({ ...match, connected }), [match, connected])
    const viewRef = useRef(current)
    const submitRef = useRef(submit)
    const listeners = useRef(new Set())
    submitRef.current = submit
    const session = useMemo(() => createOnlineSession({
        getView: () => viewRef.current,
        subscribe: listener => {
            listeners.current.add(listener)
            return () => listeners.current.delete(listener)
        },
        submit: intent => submitRef.current(intent),
    }), [])
    useEffect(() => {
        viewRef.current = current
        listeners.current.forEach(listener => listener(current))
    }, [current])
    return <AppMatchSurface embedded><SessionLiveBoard session={session} history={history} controllers={controllers} botTurn={BOT_LEVELS.includes(controllers[match.currentPlayer])} locked={!connected} preview={false} onLeave={onLeave} onPlayAgain={onPlayAgain} playAgainLabel={playAgainLabel} resultError={resultError}/></AppMatchSurface>
}

// Actual room UI; the server supplies all membership and revision state.
export default function PrivateRooms({ adapter, subject, initialInvite = '', solo = false, resumeOnly = false, unified = false, joinOnly = false, onBack }) {
    const [room, setRoom] = useState(null)
    const [invite, setInvite] = useState(null)
    const [joinValue, setJoinValue] = useState(initialInvite)
    const [settingUp, setSettingUp] = useState(false)
    const [busy, setBusy] = useState(true)
    const [connected, setConnected] = useState(false)
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState('')
    const active = useRef(false)
    const inFlight = useRef(null)
    const pendingCommand = useRef(null)
    const visibleRoomId = useRef(null)

    const request = useCallback(async (action, data = {}) => {
        // Keep polling and commands serialized. A command waits for an
        // in-flight poll; the server still rejects a stale expected revision.
        while (inFlight.current) {
            if (action === 'mine') return false
            await inFlight.current
            if (!active.current) return false
        }
        let release
        inFlight.current = new Promise(resolve => { release = resolve })
        if (action !== 'mine') setBusy(true)
        if (action !== 'mine') setError('')
        try {
            const result = await adapter.roomRequest(subject, { action, ...data })
            if (!active.current) return false
            // A finished room is recoverable through Resume, but must never
            // intercept a fresh Friends/Bots entry. Keep showing the result to
            // a player already viewing that room, including across polls.
            const recovered = result.room
            const hideFinished = action === 'mine' && !resumeOnly && recovered?.match &&
                recovered.canLeave && visibleRoomId.current !== recovered.id
            const next = hideFinished ? null : recovered
            visibleRoomId.current = next?.id ?? null
            setRoom(next)
            setConnected(true)
            setLoaded(true)
            setInvite(previous => next && next.hostSeat === next.viewerSeat
                ? result.invite ? { roomId: next.id, code: result.invite, expires: next.inviteExpiresAt }
                    : previous && previous.roomId === next.id && previous.expires === next.inviteExpiresAt && previous.expires > Date.now() ? previous : null
                : null)
            if (action === 'create' || action === 'createSolo' || action === 'join' || action === 'rematch') {
                setSettingUp(false)
                setJoinValue('')
            }
            if (action === 'mine') setError(previous => previous === 'Connection to the private room is unavailable.' ? '' : previous)
            return true
        } catch (reason) {
            if (active.current) {
                setLoaded(true)
                setConnected(false)
                setError(errors[reason.message] || 'Connection to the private room is unavailable.')
            }
            return false
        } finally {
            inFlight.current = null
            release()
            if (active.current) setBusy(false)
        }
    }, [adapter, subject, resumeOnly])

    useEffect(() => {
        active.current = true
        const stopPolling = startRoomPolling(() => inFlight.current ? null : request('mine'))
        return () => { active.current = false; stopPolling() }
    }, [request])

    const roomId = room?.id
    const matchId = room?.match?.id
    // History is a separate read-only response. Never send it through request(),
    // whose room-state handling is reserved for polling and game commands.
    const loadHistoryPage = useCallback(async beforeRevision => {
        const result = await adapter.roomRequest(subject, { action: 'history', roomId, matchId, beforeRevision })
        return result.history
    }, [adapter, subject, roomId, matchId])
    const history = useMemo(() => ({ connected, loadPage: loadHistoryPage }), [connected, loadHistoryPage])

    const mutate = (action, data) => {
        if (!room || busy || !connected) return
        return request(action, { roomId: room.id, revision: room.revision, ...data })
    }

    if (!room && !resumeOnly && (unified || joinOnly)) return <HomePage>{t => <div className="sk-next-auth-inline">
        {error && <Notice role="alert">{error}</Notice>}
        {!connected && <Notice role="status">{t(loaded ? 'reconnecting' : 'checkingRooms')}</Notice>}
        {unified ? <OnlineMatchSetup t={t} onBack={onBack} disabled={busy || !connected} backDisabled={busy}
            onSubmit={setup => {
                if (busy || !connected) return
                const action = setup.controllers.slice(1).every(isBot) ? 'createSolo' : 'create'
                request(action, { setup })
            }}/> : <JoinForm t={t} invite={joinValue} onChange={setJoinValue}
            disabled={busy || !connected} canJoin={Boolean(readInvite(joinValue))} backDisabled={busy}
            onJoin={() => { const code = readInvite(joinValue); if (connected && !busy && code) request('join', { invite: code }) }} onBack={onBack}/>}
    </div>}</HomePage>

    if (!resumeOnly && (settingUp || (solo && loaded)) && !room) return <>
        {error && <p role="alert">{error}</p>}
        <MatchSetup participantMode={solo ? 'bots' : 'friends'} submitLabel={solo ? 'Start private match' : 'Create private room'}
            onBack={solo ? onBack : () => setSettingUp(false)}
            onPlay={busy || !connected ? undefined : setup => request(solo ? 'createSolo' : 'create', { setup })}/>
    </>

    if (room?.match) {
        const match = room.match
        const leaveFinished = room.canLeave ? async () => {
            if (await mutate('leave')) onBack()
        } : undefined
        const abandon = room.canAbandon ? async () => {
            const others = room.seats.some(seat => seat.id !== room.viewerSeat && seat.controller === 'human' && seat.occupied)
            const consequence = others ? 'A Medium bot will take your place.' : 'This match will close.'
            if (!window.confirm('Abandon this match permanently? ' + consequence + ' You can start a new match immediately.')) return
            if (await mutate('abandon', { confirmed: true, matchId: match.id, expectedRevision: match.revision })) onBack()
        } : undefined
        const playAgain = room.canRematch ? () => mutate('rematch', { matchId: match.id }) : undefined
        const playAgainLabel = room.hostSeat === room.viewerSeat && !room.rematchAvailable ? 'Play again' : 'Join rematch'
        return <div className="sk-live-private-match">
            <header className="sk-online-match-status">
                <h1>Private match</h1>
                <p>You are Player {room.viewerSeat + 1} · {match.currentPlayer === room.viewerSeat ? 'Your turn' : 'Waiting for Player ' + (match.currentPlayer + 1)}</p>
                {!connected && <p role="status">Reconnecting — actions are unavailable.</p>}
                {error && <p role="alert">{error}</p>}
                {match.botStatus === 'paused' && <p role="alert">Bot progression paused. The server could not complete its next legal action.</p>}
                {match.botStatus === 'thinking' && <p role="status">{botLabel(room.seats[match.currentPlayer]?.controller)} is playing.</p>}
            </header>
            {match.state
                ? <LivePrivateMatch key={subject + ':' + match.id} match={match} history={history} controllers={room.seats.map(s => s.controller)}
                    connected={connected && !busy} onLeave={leaveFinished} onPlayAgain={playAgain} playAgainLabel={playAgainLabel} resultError={error} submit={async ({ expectedRevision, action }) => {
                        const key = JSON.stringify([match.id, expectedRevision, action])
                        const previous = pendingCommand.current
                        const commandId = previous?.key === key ? previous.commandId : window.crypto.randomUUID()
                        pendingCommand.current = { key, commandId }
                        const accepted = await request('matchCommand', {
                            roomId: room.id, matchId: match.id, expectedRevision,
                            commandId, protocolVersion: match.protocolVersion, intent: action,
                        })
                        if (!accepted) throw new Error('Match command not confirmed')
                        pendingCommand.current = null
                    }}/>
                : <section className="sk-setup-panel" role="status">
                    <h2>Match unavailable</h2>
                    <p>Reconnect to receive the authorized match view.</p>
                </section>}
            <footer className="sk-online-match-navigation">
                <button type="button" disabled={busy} onClick={onBack}>Back to online profile</button>
                {abandon && <button type="button" disabled={busy || !connected} onClick={abandon}>Abandon match</button>}
                {leaveFinished && <button type="button" disabled={busy || !connected} onClick={leaveFinished}>Leave room</button>}
                {room.canLeave && !room.canRematch && <small>Waiting for the host to open a rematch.</small>}
                <button type="button" disabled={busy} onClick={() => request('mine')}>Refresh match</button>
            </footer>
        </div>
    }

    const showLobby = !resumeOnly || room?.rematchLobby
    const isHost = room && room.hostSeat === room.viewerSeat
    const ownSeat = room?.seats.find(seat => seat.id === room.viewerSeat)
    const allReady = room?.seats.every(seat => seat.occupied && seat.ready)
    const inviteLink = invite && window.location.origin + '/#/online?invite=' + invite.code
    return <main className="sk-match-setup sk-online-entry">
        <header className="sk-setup-brand"><h1>Private room</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Private room">
                {error && <p role="alert">{error}</p>}
                {!connected && <p role="status">{loaded ? 'Reconnecting — actions are unavailable.' : 'Checking private rooms…'}</p>}
                {resumeOnly && connected && loaded && !room?.match && !room?.rematchLobby && <p role="status">No active private match for this account.</p>}
                {!resumeOnly && !room && loaded && <>
                    <h2>Play with Friends</h2>
                    <Fab size="medium" variant="extended" disabled={!connected || busy} onClick={() => setSettingUp(true)}>Create private room</Fab>
                    <form onSubmit={event => {
                        event.preventDefault()
                        const code = readInvite(joinValue)
                        if (code) request('join', { invite: code })
                    }}>
                        <label htmlFor="private-room-invite">Invitation link or code</label>
                        <input id="private-room-invite" autoComplete="off" maxLength={400} value={joinValue}
                            onChange={event => setJoinValue(event.target.value)} />
                        <Fab type="submit" size="medium" variant="extended" disabled={!connected || busy || !readInvite(joinValue)}>Join room</Fab>
                    </form>
                </>}
                {showLobby && room && <>
                    <h2>{isHost ? 'You are the host' : 'Waiting for the host'}</h2>
                    <p>Dynamic Board · {room.setup.numPlayers} players · Random</p>
                    {room.rematchLobby && <p>Rematch lobby · Everyone must be ready again.</p>}
                    <table className="sk-setup-resources">
                        <thead><tr><th>Seat</th><th>Player</th><th>Controller</th><th>Status</th></tr></thead>
                        <tbody>{room.seats.map(seat => <tr key={seat.id}>
                            <th scope="row">Player {seat.id + 1}{seat.id === room.viewerSeat ? ' (you)' : ''}{seat.id === room.hostSeat ? ' · Host' : ''}</th>
                            <td>{seat.nickname || 'Waiting for friend'}</td>
                            <td>{isHost && (seat.controller !== 'human' || !seat.occupied)
                                ? <select aria-label={'Player ' + (seat.id + 1) + ' controller'} value={seat.controller} disabled={busy || !connected}
                                    onChange={event => mutate('setController', { seat: seat.id, controller: event.target.value })}>
                                    <option value="human">Human</option>
                                    {BOT_LEVELS.map(level => <option key={level} value={level}>{botLabel(level)}</option>)}
                                </select>
                                : botLabel(seat.controller)}</td>
                            <td>{!seat.occupied ? 'Open' : seat.ready ? 'Ready' : 'Not ready'}</td>
                        </tr>)}</tbody>
                    </table>
                    <Fab variant="extended" size="medium" disabled={busy || !connected}
                        onClick={() => mutate('ready', { ready: !ownSeat?.ready })}>{ownSeat?.ready ? 'Not ready' : 'Ready'}</Fab>
                    {isHost && <>
                        <h3>Invite friends</h3>
                        {inviteLink && <><label htmlFor="room-invite-link">Private invitation</label>
                            <input id="room-invite-link" readOnly value={inviteLink} onFocus={event => event.target.select()}/>
                            <small>Copy this invitation to an invited player. Sign in first, then open the link.</small></>}
                        <Fab variant="extended" size="medium" disabled={busy || !connected} onClick={() => mutate('rotateInvite')}>
                            {inviteLink ? 'Replace invite' : 'Create invite'}
                        </Fab>
                        <p>{allReady ? 'Everyone is ready. ' : 'Waiting for players. '}{room.startSupported
                            ? 'The match starts when all humans are ready.'
                            : 'Choose a supported Dynamic Random setup.'}</p>
                        <button type="button" disabled={busy || !connected || !room.canStart}
                            onClick={() => mutate('startMatch')}>Start match</button>
                    </>}
                    <button type="button" disabled={busy || !connected} onClick={() => mutate('leave')}>Leave room</button>
                </>}
            </section>
            <section className="sk-setup-panel sk-setup-summary">
                <h2>Invite-only</h2>
                <p>Only invited players can enter. Returning to this screen preserves membership while the development server is running.</p>
                <p>Private preview. Recovery depends on the server storage configuration.</p>
            </section>
        </div>
        <footer className="sk-setup-footer">
            <button type="button" className="sk-setup-back" onClick={onBack} disabled={busy}>Back to online profile</button>
            <button type="button" disabled={busy} onClick={() => request('mine')}>Refresh room</button>
        </footer>
    </main>
}
