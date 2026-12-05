import { BOT_LEVELS, isBot } from '../../../src/game/bots/controllers'

// Local UI fixture only. No credentials, real invite, authority or match execution.
export const sampleSetup = { ruleset: 'adaptive', positions: 'random', numPlayers: 4, controllers: ['human', 'human', 'hard', 'medium'] }
export const sampleInvitation = version => 'STORYBOOK-INVITATION-' + String(version).padStart(3, '0')
const project = room => ({
    ...room,
    canStart: room.viewerSeat === room.hostSeat && room.startSupported && room.seats.every(seat => seat.occupied && seat.ready),
})
export function createLobbyScenario({ setup = sampleSetup, nickname = 'Alex', scenario = 'waiting' } = {}) {
    const viewerSeat = scenario === 'member' ? 1 : 0
    const filled = scenario === 'ready' || scenario === 'member' || scenario === 'reconnecting' || scenario === 'rematch'
    const ready = scenario === 'ready'
    const seats = setup.controllers.map((controller, id) => ({
        id, controller, occupied: id === 0 || isBot(controller) || filled,
        nickname: id === 0 ? nickname : controller === 'human' && filled ? (id === 1 ? 'Kai' : 'Surfer ' + (id + 1)) : null,
        ready: isBot(controller) || ready,
    }))
    return { connected: scenario !== 'reconnecting', invite: viewerSeat === 0 ? sampleInvitation(1) : null, inviteVersion: 1,
        room: project({ id: 'storybook-room', revision: 1, viewerSeat, hostSeat: 0, setup, seats, startSupported: true, canLeave: true, rematchLobby: scenario === 'rematch' }) }
}
export function applyLobbyScenario(state, command) {
    const { room, connected } = state
    if (command.action === 'mine') return { ...state, connected: true }
    if (!connected || command.roomId !== room.id || command.revision !== room.revision) return state
    const isHost = room.hostSeat === room.viewerSeat
    if (command.action === 'rotateInvite' && isHost) return { ...state, inviteVersion: state.inviteVersion + 1, invite: sampleInvitation(state.inviteVersion + 1), room: project({ ...room, revision: room.revision + 1 }) }
    if (command.action === 'ready' && typeof command.ready === 'boolean') return { ...state, room: project({ ...room, revision: room.revision + 1, seats: room.seats.map(seat => seat.id === room.viewerSeat ? { ...seat, ready: command.ready } : seat) }) }
    if (command.action === 'setController' && isHost && ['human', ...BOT_LEVELS].includes(command.controller)) {
        const seat = room.seats.find(seat => seat.id === command.seat)
        if (!seat || (seat.controller === 'human' && seat.occupied)) return state
        const seats = room.seats.map(seat => {
            const next = seat.id === command.seat ? { ...seat, controller: command.controller, occupied: isBot(command.controller), nickname: null } : seat
            return { ...next, ready: isBot(next.controller) }
        })
        return { ...state, room: project({ ...room, revision: room.revision + 1, seats, setup: { ...room.setup, controllers: seats.map(seat => seat.controller) } }) }
    }
    return state
}
