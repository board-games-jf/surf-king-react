import React, { useRef, useState } from 'react'
import { isBot } from '../../game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { ControllerIcon, ControllerCarousel } from '../../pages/LocalPage/PlayerControllerPicker'
import { Action, Notice, StatusBadge } from '../../components/Board/CoastalPrimitives'
import CopyIcon from '@material-ui/icons/FileCopyOutlined'

// Read the room projection, not private server state. canStart is supplied by the adapter.
export default function PrivateLobby({ room, invite, connected = true, busy = false, onCommand, onBack, t }) {
    const isHost = room.viewerSeat === room.hostSeat
    const ownSeat = room.seats.find(seat => seat.id === room.viewerSeat)
    const readyCount = room.seats.filter(seat => seat.occupied && seat.ready).length
    const locked = !connected || busy
    const [copyResult, setCopyResult] = useState(null)
    const copyStatus = copyResult && copyResult.invite === invite ? copyResult.status : ''
    const invitationInput = useRef(null)
    const command = (action, data = {}) => {
        if (!locked) onCommand({ action, roomId: room.id, revision: room.revision, ...data })
    }
    const copyInvite = async () => {
        try {
            await navigator.clipboard.writeText(invite)
            setCopyResult({ invite, status: 'copied' })
        } catch {
            invitationInput.current?.focus()
            invitationInput.current?.select()
            setCopyResult({ invite, status: 'copyFailed' })
        }
    }
    return <section className="sk-next-lobby" aria-label={t('privateRoom')}>
        <header className="sk-next-lobby-heading">
            <h2>{t('privateRoom')}</h2>
            <small>{t('dynamicRandom')} · {t('roomCount', { count: room.setup.numPlayers })}</small>
        </header>
        {!connected && <Notice as="p" role="status">{t('reconnecting')}</Notice>}
        {room.rematchLobby && <Notice as="p">{t('rematchLobby')}</Notice>}
        {isHost && <section className="sk-next-lobby-invite" aria-label={t('inviteFriends')}>
            <div className="sk-next-row sk-next-lobby-invite-heading">
                <strong>{t('inviteFriends')}</strong>
                <Action tone="quiet" disabled={locked} onClick={() => { setCopyResult(null); command('rotateInvite') }}>{t(invite ? 'replaceInvite' : 'createInvite')}</Action>
            </div>
            {invite && <div className="sk-next-lobby-invite-row">
                <input ref={invitationInput} aria-label={t('privateInvite')} value={invite} readOnly onFocus={event => event.target.select()}/>
                <Action tone="secondary" aria-label={t('copyInvite')} title={t('copyInvite')} disabled={locked} onClick={copyInvite}><CopyIcon aria-hidden="true"/></Action>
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
                const player = t('player', { number: seat.id + 1 })
                const label = seat.controller === 'human' ? (seat.nickname || player) : editable ? player : t(seat.controller)
                return <div key={seat.id} className="sk-next-seat sk-next-lobby-seat" role="group" aria-label={player} style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[seat.id] }}>
                    <div className="sk-next-lobby-player-icon"><ControllerIcon level={seat.controller}/></div>
                    <div className="sk-next-lobby-person">
                        <strong>{label}</strong>
                        {(label !== player || seat.id === room.viewerSeat || seat.id === room.hostSeat) && <small>{label !== player ? player : ''}{seat.id === room.viewerSeat ? ' · ' + t('you') : ''}{seat.id === room.hostSeat ? ' · ' + t('host') : ''}</small>}
                    </div>
                    <StatusBadge data-ready={seat.occupied && seat.ready}>{t(!seat.occupied ? 'openSeat' : seat.ready ? 'ready' : 'notReady')}</StatusBadge>
                    {editable && <div className="sk-next-lobby-controller"><ControllerCarousel value={seat.controller} text={t} label={t('controllerChange', { controller: player })} disabled={locked} onChange={controller => command('setController', { seat: seat.id, controller })}/></div>}
                </div>
            })}
        </div>
        {!room.startSupported && <Notice as="p">{t('unsupportedSetup')}</Notice>}
        <div className="sk-next-lobby-actions">
            <Action tone={isHost ? 'secondary' : 'primary'} aria-pressed={Boolean(ownSeat?.ready)} disabled={locked || !ownSeat} onClick={() => command('ready', { ready: !ownSeat.ready })}>{t(ownSeat?.ready ? 'markNotReady' : 'markReady')}</Action>
            {isHost ? <Action disabled={locked || !room.canStart} onClick={() => command('startMatch')}>{t('startGame')}</Action> : <small>{t('waitingHost')}</small>}
            <div className="sk-next-row sk-next-lobby-nav">
                {onBack && <Action tone="quiet" disabled={busy} onClick={onBack}>{t('backProfile')}</Action>}
                <Action tone="quiet" disabled={busy} onClick={() => onCommand({ action: 'mine' })}>{t('refreshRoom')}</Action>
                <Action tone="danger" disabled={locked || !room.canLeave} onClick={() => command('leave')}>{t('leaveRoom')}</Action>
            </div>
        </div>
    </section>
}
