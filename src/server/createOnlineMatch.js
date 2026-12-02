import { Client } from 'boardgame.io/client'
import { publicHistoryPage, publicEvent } from './publicHistory.cjs'
import { appendVisualFrame, readVisualWindow } from './publicVisualFrames.cjs'
import { describeCommittedAction } from '../game/historyPresentation'
import { collectCombatCue, collectLifecycleCues } from '../game/combatPresentation'
import { resolveGameDefinition } from '../game/editionPresentation'
import { legalR1Intents, projectR1Gameplay } from './r1OnlineContract'
import { BOT_LEVELS, isBot, r1DecisionView } from '../game/bots/controllers'
import { chooseR1BotAction } from '../game/bots/r1Policy'

const clone = value => JSON.parse(JSON.stringify(value))
const fail = code => { throw Object.assign(new Error(code), { roomCode: code }) }
// Bump the rules version on any incompatible engine/state change. Checkpoints
// are trusted server storage only, never HTTP request bodies or browser state.
const CHECKPOINT_VERSION = 1
const RULES_VERSION = 'dynamic-random-v1'
const terminal = state => state.G.winner != null || Boolean(state.ctx.gameover)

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
    schedule = (callback, delay) => setTimeout(callback, delay), botDelay = 1200, restoredRecord, restoredBotFailure = false, now = Date.now }) {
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

    let record = restoredRecord ? clone(restoredRecord) : { state: run(), receipts: [], events: [] }
    if (record.state.G.draft || !Number.isInteger(record.state._stateID)) fail('MATCH_UNAVAILABLE')
    // Legacy terminal checkpoints lack the original completion timestamp. Give
    // them at most one viewing window from their first upgraded observation.
    if (terminal(record.state) && record.finishedAt == null) record.finishedAt = now()
    if (!restoredRecord) commit(record)

    let botsStarted = false
    let pendingBot = null
    let botFailed = restoredBotFailure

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
            // Same bounded public presentation window for all authenticated seats.
            visualFrames: readVisualWindow(record.visualFrames, controllers.length, state._stateID),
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
        // Derive history from the same public projections used by every viewer.
        // Never feed an opponent's hand or a raw engine log to the formatter.
        const before = projectR1Gameplay(state, -1)
        const after = projectR1Gameplay(candidate, -1)
        const args = intent.type === 'useCard' ? [null, ...intent.args.slice(1)] : intent.args
        const action = describeCommittedAction(after, before, intent.type, seat, args)
        const combat = intent.type === 'dropIn' && collectCombatCue(before.G, after.G)
        if (combat) action.details.push({ kind: 'dice', attack: combat.attackerDice, defense: combat.defenderDice })
        for (const cue of collectLifecycleCues(before.G, after.G)) {
            if (cue.kind !== 'fall') continue
            for (const rider of cue.riders) {
                if (!action.details.some(d => d.kind === 'fall' && (d.playerId ?? seat) === rider.playerId))
                    action.details.push({ kind: 'fall', text: 'Fell off the board', playerId: rider.playerId })
            }
        }
        const event = publicEvent({ revision: candidate._stateID, seat, type: intent.type,
            round: before.G.turn, cardName: action.cardName, details: action.details,
            ...(intent.type === 'resolveSwap' ? { swapAccepted: intent.args[0] } : {}) }, controllers.length)
        const next = {
            state: candidate,
            ...(terminal(candidate) ? { finishedAt: now() } : {}),
            receipts: [...record.receipts, { seat, commandId, expectedRevision, key }],
            // Commit safe action metadata together with the authoritative state and receipt.
            events: [...record.events, event],
            visualFrames: appendVisualFrame(record.visualFrames, state._stateID, candidate._stateID, after.G, controllers.length),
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
    // Confirmed abandonment is a lifecycle commit, not an engine move.
    // Advance the revision/receipt/frame chain without changing resources or RNG.
    // Only the authenticated room service invokes this method.
    function abandon(seat, expectedRevision) {
        if (controllers[seat] !== 'human' || controllers.filter(c => c === 'human').length < 2 || terminal(record.state)) fail('MATCH_UNAVAILABLE')
        const { state } = record
        if (state._stateID !== expectedRevision) fail('STALE_REVISION')
        if (record.receipts.length >= 10000 || !Number.isSafeInteger(state._stateID + 1)) fail('ROOM_LIMIT')
        const revision = state._stateID + 1
        const candidate = { ...state, _stateID: revision }
        const event = publicEvent({ revision, seat, type: 'abandon', round: state.G.turn, details: [] }, controllers.length)
        const next = {
            ...record, state: candidate,
            receipts: [...record.receipts, { seat, commandId: 'server:abandon:' + revision,
                expectedRevision, key: JSON.stringify(['abandon', []]) }],
            events: [...record.events, event],
            visualFrames: appendVisualFrame(record.visualFrames, expectedRevision, revision,
                projectR1Gameplay(candidate, -1).G, controllers.length),
        }
        commit(next)
        record = next
        controllers[seat] = 'medium'
        // Fence any old bot ticket with the new revision and re-arm.
        pendingBot = null
        scheduleBot()
    }
    function startBots() {
        botsStarted = true
        scheduleBot()
    }
    const checkpoint = () => clone({
        schemaVersion: CHECKPOINT_VERSION, rulesVersion: RULES_VERSION,
        id, seed, setup: { ...setup, controllers }, record, botFailed,
    })
    // Stop old tickets when a room service shuts down or hands ownership over.
    function stopBots() {
        botsStarted = false
        pendingBot = null
    }
    const isFinished = () => terminal(record.state)
    const finishedAt = () => record.finishedAt ?? null
    const history = (seat, beforeRevision) => {
        if (controllers[seat] !== 'human') fail('FORBIDDEN')
        return { matchId: id, revision: record.state._stateID,
            ...publicHistoryPage(record.events, beforeRevision, controllers.length) }
    }
    return { id, view, submit, startBots, stopBots, checkpoint, isFinished, finishedAt, history, abandon }
}


export function restoreOnlineMatch(saved, options = {}) {
    const invalid = () => fail('INVALID_CHECKPOINT')
    if (!saved || saved.schemaVersion !== CHECKPOINT_VERSION || saved.rulesVersion !== RULES_VERSION ||
        typeof saved.id !== 'string' || !saved.id || typeof saved.seed !== 'string' || !saved.seed ||
        !supportsOnlineMatch(saved.setup) || typeof saved.botFailed !== 'boolean') invalid()
    const { state, receipts, events } = saved.record || {}
    const count = saved.setup.numPlayers
    if (!state || !Number.isSafeInteger(state._stateID) || state._stateID < 0 ||
        state.G?.ruleset !== 'R1' || state.G.draft || !Array.isArray(state.G.activeCellIds) ||
        !Array.isArray(state.G.deck) || !Array.isArray(state.G.cells) || !Array.isArray(state.G.discardedCards) ||
        !state.plugins?.random?.data || state.ctx?.numPlayers !== count ||
        !/^[0-6]$/.test(String(state.ctx.currentPlayer)) || Number(state.ctx.currentPlayer) >= count ||
        Object.keys(state.G.players || {}).length !== count ||
        Array.from({ length: count }, (_, seat) => state.G.players[seat]).some(player =>
            !player || !Array.isArray(player.cards) || !Array.isArray(player.activeCard)) ||
        !Array.isArray(receipts) || !Array.isArray(events) || receipts.length !== events.length || receipts.length > 10000) invalid()
    const completion = saved.record.finishedAt
    if (completion !== undefined && (!terminal(state) || !Number.isSafeInteger(completion) || completion < 0)) invalid()
    const keys = new Set()
    let last = -1
    for (let i = 0; i < receipts.length; i++) {
        const receipt = receipts[i], event = events[i]
        if (!receipt || !event || !Number.isInteger(receipt.seat) || receipt.seat < 0 || receipt.seat >= count ||
            typeof receipt.commandId !== 'string' || typeof receipt.key !== 'string' ||
            !Number.isSafeInteger(receipt.expectedRevision) || !Number.isSafeInteger(event.revision) ||
            receipt.expectedRevision < 0 || event.revision <= receipt.expectedRevision ||
            (i > 0 && receipt.expectedRevision !== last) || event.seat !== receipt.seat ||
            event.revision > state._stateID || typeof event.type !== 'string') invalid()
        const key = receipt.seat + ':' + receipt.commandId
        if (keys.has(key)) invalid()
        keys.add(key)
        last = event.revision
    }
    if (events.length && last !== state._stateID) invalid()
    const frames = readVisualWindow(saved.record.visualFrames, count, state._stateID)
    if (frames.some((frame, i) => {
        const index = events.length - frames.length + i
        return events[index]?.revision !== frame.revision || receipts[index]?.expectedRevision !== frame.fromRevision
    })) invalid()
    // A persisted paused bot must not be silently restarted. Its recovery policy
    // remains an operator decision. No provider data is exposed in the error.
    return createOnlineMatch({ ...options, setup: clone(saved.setup), id: saved.id, seed: saved.seed,
        restoredRecord: saved.record, restoredBotFailure: saved.botFailed })
}
