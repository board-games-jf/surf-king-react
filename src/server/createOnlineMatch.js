import { Client } from 'boardgame.io/client'
import { resolveGameDefinition } from '../game/editionPresentation'
import { legalR1Intents, projectR1Gameplay } from './r1OnlineContract'
import { BOT_LEVELS, isBot, r1DecisionView } from '../game/bots/controllers'
import { chooseR1BotAction } from '../game/bots/r1Policy'

const clone = value => JSON.parse(JSON.stringify(value))
const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }

// Dynamic Random is the only approved online setup. Local editions remain unchanged.
// Both human and bot seats use the same authoritative command execution.
export function supportsOnlineMatch(setup) {
    return (setup?.ruleset === 'adaptive' && setup.positions === 'random') &&
        Number.isInteger(setup.numPlayers) && setup.numPlayers >= 2 && setup.numPlayers <= 7 &&
        Array.isArray(setup.controllers) && setup.controllers.length === setup.numPlayers &&
        setup.controllers.includes('human') &&
        setup.controllers.every(controller => controller === 'human' || BOT_LEVELS.includes(controller))
}

export function createOnlineMatch({ setup, id, seed, commit = () => {},
    schedule = (callback, delay) => setTimeout(callback, delay), botDelay = 1200 }) {
    if (!supportsOnlineMatch(setup)) fail('MATCH_UNAVAILABLE')
    const controllers = setup.controllers.slice()
    const game = { ...resolveGameDefinition(setup), seed }
    function run(previous, intent) {
        const client = Client({ game, numPlayers: setup.numPlayers, debug: false })
        try {
            client.start()
            if (previous) client.store.dispatch({ type: 'RESET', state: clone(previous), clientOnly: true })
            if (intent) client.moves[intent.type](...intent.args)
            return clone(client.store.getState())
        } finally { client.stop() }
    }

    let record = { state: run(), receipts: [], events: [] }
    if (record.state.G.draft || !Number.isInteger(record.state._stateID)) fail('MATCH_UNAVAILABLE')
    commit(record)

    let botsStarted = false
    let pendingBot = null
    let botFailed = false

    const view = seat => {
        if (controllers[seat] !== 'human') fail('FORBIDDEN')
        const { state } = record
        const { G, ctx } = state
        const legalIntents = legalR1Intents(G, ctx, seat)
        return {
            id, revision: state._stateID, viewerSeat: seat, protocolVersion: 1,
            stage: 'gameplay',
            currentPlayer: Number(ctx.currentPlayer),
            botStatus: botFailed ? 'paused' : isBot(controllers[Number(ctx.currentPlayer)]) && G.winner == null && !ctx.gameover ? 'thinking' : null,
            moveNames: [...new Set(legalIntents.map(intent => intent.type))],
            legalIntents,
            state: projectR1Gameplay(state, seat),
        }
    }

    function apply(seat, input) {
        if (!input || input.matchId !== id || input.protocolVersion !== 1 ||
            Object.keys(input).sort().join(',') !== 'commandId,expectedRevision,intent,matchId,protocolVersion' ||
            typeof input.commandId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(input.commandId) ||
            !Number.isInteger(input.expectedRevision) ||
            !input.intent || Object.keys(input.intent).sort().join(',') !== 'args,type' ||
            typeof input.intent.type !== 'string' || !Array.isArray(input.intent.args) ||
            input.intent.args.length > 3 || input.intent.args.some(arg => !Number.isInteger(arg) && typeof arg !== 'boolean')) fail('INVALID_ACTION')
        const { commandId, expectedRevision, intent } = input
        const key = JSON.stringify([intent.type, intent.args])
        const previous = record.receipts.find(receipt => receipt.seat === seat && receipt.commandId === commandId)
        if (previous) {
            if (previous.expectedRevision !== expectedRevision || previous.key !== key) fail('COMMAND_CONFLICT')
            return
        }
        const { state } = record
        if (state._stateID !== expectedRevision) fail('STALE_REVISION')
        if (String(state.ctx.currentPlayer) !== String(seat)) fail('FORBIDDEN')
        if (!legalR1Intents(state.G, state.ctx, seat).some(allowed => JSON.stringify([allowed.type, allowed.args]) === key)) fail('INVALID_ACTION')
        // Bound memory use for the local preview. Never evict receipts mid-match.
        if (record.receipts.length >= 10000) fail('ROOM_LIMIT')
        const candidate = run(state, intent)
        if (candidate._stateID <= state._stateID) fail('INVALID_ACTION')
        const next = {
            state: candidate,
            receipts: [...record.receipts, { seat, commandId, expectedRevision, key }],
            // Store only public action identity here, never a private hand index.
            events: [...record.events, { revision: candidate._stateID, seat, type: intent.type }],
        }
        commit(next)
        record = next
    }

    // One server-owned work item per committed match revision and acting seat.
    // No browser callback, host authority or hidden-information policy input.
    function scheduleBot() {
        if (!botsStarted || pendingBot || botFailed) return
        const { state } = record
        const seat = Number(state.ctx.currentPlayer)
        if (!isBot(controllers[seat]) || state.G.winner != null || state.ctx.gameover) return
        const ticket = { revision: state._stateID, seat }
        pendingBot = ticket
        try {
            const timer = schedule(() => {
                if (pendingBot !== ticket) return
                pendingBot = null
                const current = record.state
                if (current._stateID !== ticket.revision || Number(current.ctx.currentPlayer) !== seat ||
                    current.G.winner != null || current.ctx.gameover) {
                    scheduleBot()
                    return
                }
                try {
                    const policy = r1DecisionView(current.G, current.ctx)
                    const chosen = chooseR1BotAction(policy.G, policy.ctx, controllers[seat])
                    if (!chosen) fail('INVALID_ACTION')
                    apply(seat, {
                        matchId: id, protocolVersion: 1, expectedRevision: ticket.revision,
                        commandId: 'server-bot-' + seat + '-' + String(ticket.revision).padStart(8, '0'),
                        intent: { type: chosen.move, args: chosen.args },
                    })
                } catch {
                    // Pause safely rather than bypass legality or spin on failure.
                    botFailed = true
                }
                scheduleBot()
            }, botDelay)
            timer?.unref?.()
        } catch {
            pendingBot = null
            botFailed = true
        }
    }

    function submit(seat, input) {
        if (controllers[seat] !== 'human') fail('FORBIDDEN')
        apply(seat, input)
        scheduleBot()
        return view(seat)
    }
    function startBots() {
        botsStarted = true
        scheduleBot()
    }
    return { id, view, submit, startBots }
}
