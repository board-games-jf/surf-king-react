import React, { useCallback, useEffect, useRef, useState } from 'react'
import MatchSetup from '../LocalPage/MatchSetup'
import { BOT_LEVELS, botLabel } from '../../game/bots/controllers'
import { Fab } from '../../components/Fab'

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

// Actual room UI; the server supplies all membership and revision state.
export default function PrivateRooms({ adapter, subject, initialInvite = '', onBack }) {
    const [room, setRoom] = useState(null)
    const [invite, setInvite] = useState(null)
    const [joinValue, setJoinValue] = useState(initialInvite)
    const [settingUp, setSettingUp] = useState(false)
    const [busy, setBusy] = useState(true)
    const [connected, setConnected] = useState(false)
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState('')
    const active = useRef(false)
    const inFlight = useRef(false)

    const request = useCallback(async (action, data = {}) => {
        if (inFlight.current) return false
        inFlight.current = true
        setBusy(true)
        if (action !== 'mine') setError('')
        try {
            const result = await adapter.roomRequest(subject, { action, ...data })
            if (!active.current) return false
            const next = result.room
            setRoom(next)
            setConnected(true)
            setLoaded(true)
            setInvite(previous => next && next.hostSeat === next.viewerSeat
                ? result.invite ? { code: result.invite, expires: next.inviteExpiresAt }
                    : previous?.expires === next.inviteExpiresAt && previous.expires > Date.now() ? previous : null
                : null)
            if (action === 'create' || action === 'join') {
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
            inFlight.current = false
            if (active.current) setBusy(false)
        }
    }, [adapter, subject])

    useEffect(() => {
        active.current = true
        request('mine')
        const timer = setInterval(() => request('mine'), 5000)
        return () => { active.current = false; clearInterval(timer) }
    }, [request])

    const mutate = (action, data) => {
        if (!room || busy || !connected) return
        return request(action, { roomId: room.id, revision: room.revision, ...data })
    }

    if (settingUp && !room) return <>
        {error && <p role="alert">{error}</p>}
        <MatchSetup participantMode="friends" submitLabel="Create private room"
            onBack={() => setSettingUp(false)}
            onPlay={busy || !connected ? undefined : setup => request('create', { setup })}/>
    </>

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
                {!room && loaded && <>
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
                {room && <>
                    <h2>{isHost ? 'You are the host' : 'Waiting for the host'}</h2>
                    <p>{room.setup.ruleset === 'adaptive' ? 'Dynamic Board' : room.setup.ruleset === 'R1' ? 'Fixed Board' : 'Classic'} · {room.setup.numPlayers} players · {room.setup.positions === 'draft' ? 'Strategic Draft' : 'Standard setup'}</p>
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
                            <small>Copy this link to another browser profile on this computer. Sign in first, then open the link.</small></>}
                        <Fab variant="extended" size="medium" disabled={busy || !connected} onClick={() => mutate('rotateInvite')}>
                            {inviteLink ? 'Replace invite' : 'Create invite'}
                        </Fab>
                        <p>{allReady ? 'Everyone is ready. ' : 'Waiting for players. '}Match start is not connected yet.</p>
                        <button type="button" disabled>Start match</button>
                    </>}
                    <button type="button" disabled={busy || !connected} onClick={() => mutate('leave')}>Leave room</button>
                </>}
            </section>
            <section className="sk-setup-panel sk-setup-summary">
                <h2>Invite-only</h2>
                <p>Only invited players can enter. Returning to this screen preserves membership while the development server is running.</p>
                <p>Local development only. Rooms are lost when the server restarts. No actual match can start yet.</p>
            </section>
        </div>
        <footer className="sk-setup-footer">
            <button type="button" className="sk-setup-back" onClick={onBack} disabled={busy}>Back to online profile</button>
            <button type="button" disabled={busy} onClick={() => request('mine')}>Refresh room</button>
        </footer>
    </main>
}
