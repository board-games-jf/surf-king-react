import React, { useRef, useState } from 'react'
import { BOT_LEVELS, isBot } from '../../../src/game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../../src/constants/playerBoardColors'
import { ControllerIcon } from '../../../src/pages/LocalPage/PlayerControllerPicker'
import Chevron from '../../../src/components/Icons/Chevron'
import CopyIcon from '@material-ui/icons/FileCopyOutlined'

// Read the room projection, not private server state. canStart is supplied by the adapter.
export default function PrivateLobby({ room, invite, connected = true, busy = false, onCommand, t, Action }) {
    const isHost = room.viewerSeat === room.hostSeat
    const ownSeat = room.seats.find(seat => seat.id === room.viewerSeat)
    const readyCount = room.seats.filter(seat => seat.occupied && seat.ready).length
    const locked = !connected || busy
    const [copyStatus, setCopyStatus] = useState('')
    const invitationInput = useRef(null)
    const command = (action, data = {}) => {
        if (!locked) onCommand({ action, roomId: room.id, revision: room.revision, ...data })
    }
    const copyInvite = async () => {
        try {
            await navigator.clipboard.writeText(invite)
            setCopyStatus('copied')
        } catch {
            invitationInput.current?.focus()
            invitationInput.current?.select()
            setCopyStatus('copyFailed')
        }
    }
    return <section className="sk-next-lobby" aria-label={t('privateRoom')}>
        <header className="sk-next-lobby-heading">
            <h2>{t('privateRoom')}</h2>
            <small>{t('dynamicRandom')} · {t('roomCount', { count: room.setup.numPlayers })}</small>
        </header>
        {!connected && <p className="sk-next-notice" role="status">{t('reconnecting')}</p>}
        {room.rematchLobby && <p className="sk-next-notice">{t('rematchLobby')}</p>}
        {isHost && <section className="sk-next-lobby-invite" aria-label={t('inviteFriends')}>
            <div className="sk-next-row sk-next-lobby-invite-heading">
                <strong>{t('inviteFriends')}</strong>
                <Action tone="quiet" disabled={locked} onClick={() => { setCopyStatus(''); command('rotateInvite') }}>{t(invite ? 'replaceInvite' : 'createInvite')}</Action>
            </div>
            {invite && <div className="sk-next-lobby-invite-row">
                <input ref={invitationInput} aria-label={t('privateInvite')} value={invite} readOnly onFocus={event => event.target.select()}/>
                <Action tone="secondary" aria-label={t('copyInvite')} title={t('copyInvite')} onClick={copyInvite}><CopyIcon aria-hidden="true"/></Action>
            </div>}
            {copyStatus && <small role="status">{t(copyStatus)}</small>}
        </section>}
        <div className="sk-next-lobby-progress">
            <strong>{t(readyCount === room.seats.length ? 'allReady' : 'waiting')}</strong>
            <small>{t('readyCount', { ready: readyCount, total: room.seats.length })}</small>
            <progress aria-label={t('readyCount', { ready: readyCount, total: room.seats.length })} max={room.seats.length} value={readyCount}/>
        </div>
        <div className="sk-next-lobby-roster" role="group" aria-label={t('participants')}>
            {room.seats.map(seat => {
                const editable = isHost && (isBot(seat.controller) || !seat.occupied)
                const label = seat.controller === 'human' ? (seat.nickname || t('openSeat')) : t(seat.controller)
                const player = t('player', { number: seat.id + 1 })
                return <div key={seat.id} className="sk-next-seat sk-next-lobby-seat" role="group" aria-label={player} style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[seat.id] }}>
                    <div className="sk-next-lobby-player-icon"><ControllerIcon level={seat.controller}/></div>
                    <div className="sk-next-lobby-person">
                        <strong>{label}</strong>
                        <small>{player}{seat.id === room.viewerSeat ? ' · ' + t('you') : ''}{seat.id === room.hostSeat ? ' · ' + t('host') : ''}</small>
                    </div>
                    <span className="sk-next-chip" data-ready={seat.occupied && seat.ready}>{t(!seat.occupied ? 'openSeat' : seat.ready ? 'ready' : 'notReady')}</span>
                    {editable && <label className="sk-next-lobby-controller"><span className="sk-next-sr">{t('controllerChange', { controller: player })}</span><select aria-label={t('controllerChange', { controller: player })} disabled={locked} value={seat.controller} onChange={event => command('setController', { seat: seat.id, controller: event.target.value })}>
                        {['human', ...BOT_LEVELS].map(level => <option key={level} value={level}>{t(level)}</option>)}
                    </select><Chevron/></label>}
                </div>
            })}
        </div>
        {!room.startSupported && <p className="sk-next-notice">{t('unsupportedSetup')}</p>}
        <div className="sk-next-lobby-actions">
            <Action tone={isHost ? 'secondary' : 'primary'} aria-pressed={Boolean(ownSeat?.ready)} disabled={locked || !ownSeat} onClick={() => command('ready', { ready: !ownSeat.ready })}>{t(ownSeat?.ready ? 'markNotReady' : 'markReady')}</Action>
            {isHost ? <Action disabled={locked || !room.canStart} onClick={() => command('startMatch')}>{t('startGame')}</Action> : <small>{t('waitingHost')}</small>}
            <div className="sk-next-row sk-next-lobby-nav">
                <Action tone="quiet" disabled={busy} onClick={() => onCommand({ action: 'mine' })}>{t('refreshRoom')}</Action>
                <Action tone="danger" disabled={locked || !room.canLeave} onClick={() => command('leave')}>{t('leaveRoom')}</Action>
            </div>
        </div>
    </section>
}
