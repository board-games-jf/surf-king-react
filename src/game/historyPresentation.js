import { hexNumber } from '../map/layout/hexNumber'
import { collectR1CycloneRoutes } from './terrainPresentation'
import { normalizeHistoryArgs, isClassicState } from './editionPresentation'
import { isPublicFallen } from './combatPresentation'

const names = {
    quickManeuver: 'Move',
    maneuver: 'Move',
    dropIn: 'Drop In',
    useCard: 'Play card',
    recover: 'Recover',
    pass: 'Pass',
    resolveSwap: 'Position choice',
    chooseStart: 'Choose start',
    abandon: 'Abandoned match · Medium bot took over',
}

export const historyMoveLabel = move => names[move] || (move ? move.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()) : 'Game update')

// Compare adjacent snapshots, never the last event alone: event metadata persists
// across turns and is restored with each history branch.
function terrainDetails(state, previous, player, move, args, cardName) {
    if (!previous?.G || !state.G || player == null) return []
    if (isClassicState(previous.G, previous.ctx)) {
        if (!['maneuver', 'dropIn', 'useCard'].includes(move)) return []
        const effects = []
        for (const event of state.G.classicTerrainEvents || []) {
            if (event.id <= (previous.G.classicTerrainSequence || 0)) continue
            const subject = event.playerId !== Number(player) ? { playerId: event.playerId } : {}
            if (event.source === 'Cyclone') effects.push({ kind: 'terrain', name: event.source, from: event.via, to: event.to, ...subject })
            else {
                effects.push({ kind: 'terrain', name: event.source, id: event.to,
                    delta: event.direction === 'gain' ? event.amount : -event.amount,
                    ...(event.amount === 0 && event.direction === 'loss' ? { zeroLoss: true } : {}), ...subject })
                if (event.fallen) effects.push({ kind: 'fall', text: 'Fell off the board', ...subject })
            }
        }
        return effects
    }
    const entered = ['quickManeuver', 'maneuver'].includes(move) ||
        (move === 'resolveSwap' && args[0] === true) || (move === 'useCard' && cardName === 'Change')
    if (!entered) return []
    const before = previous.G.players?.[player], after = state.G.players?.[player]
    if (!before || !after) return []
    const validHex = id => hexNumber(id, state.G.activeCellIds ?? previous.G.activeCellIds) != null
    const fresh = key => {
        const event = state.G[key]
        return event && Number.isInteger(event.id) && event.id > (previous.G[key]?.id ?? 0) &&
            String(event.playerId) === String(player) ? event : null
    }
    const effects = []
    for (const route of collectR1CycloneRoutes(previous.G, state.G)) {
        if (String(route.playerId) === String(player)) effects.push({ kind: 'terrain', name: 'Cyclone', from: route.via, to: route.to })
    }
    const energy = fresh('terrainEnergyEvent')
    if (energy && ['Shark', 'Stone', 'Storm', 'Island'].includes(energy.source) &&
        Number.isFinite(energy.amount) && energy.amount >= 0 && validHex(after.cellPosition)) {
        effects.push({ kind: 'terrain', name: energy.source, id: after.cellPosition,
            delta: energy.direction === 'gain' ? energy.amount : -energy.amount })
        if (before.energy > 0 && after.energy === 0) effects.push({ kind: 'fall', text: 'Fell off the board' })
    }
    return effects
}

export function describeAction(state, previous) {
    const entry = (state.deltalog || []).find((item) => item.action?.type === 'MAKE_MOVE')
    const payload = entry?.action?.payload
    const move = payload?.type
    const player = payload?.playerID ?? (move ? previous?.ctx?.currentPlayer : null)
    return describeCommittedAction(state, previous, move, player, payload?.args || [])
}

// The online server calls this with already public projections and explicit accepted intent.
export function describeCommittedAction(state, previous, move, player, rawArgs) {
    const args = normalizeHistoryArgs(move, rawArgs, previous)
    const playerId = id => id != null && id !== '' && Number.isInteger(Number(id)) && Number(id) >= 0 && Number(id) < 7 ? Number(id) : null
    const targetDetail = id => ({ kind: 'player', playerId: playerId(id) })
    const hexDetail = (id, landed = false) => ({ kind: 'hex', id, landed })
    const activeCellIds = state.G?.activeCellIds ?? previous?.G?.activeCellIds
    const hexLabel = id => hexNumber(id, activeCellIds) != null
    let label = historyMoveLabel(move)
    const details = []
    let cardName = null
    if (move === 'useCard') {
        // Read the original hand index before consumption; the next hand may include a draw.
        const card = previous?.G?.players?.[player]?.cards?.[args[0]]
        const event = state.G?.cardVisualEvent
        const freshEvent = event && event.id != null && previous?.G &&
            event.id !== previous.G.cardVisualEvent?.id && String(event.playerId) === String(player) &&
            (!card || card.Name === event.name) ? event : null
        const name = card?.Name || freshEvent?.name
        if (name) { cardName = name; label += ': ' + name }
        const target = freshEvent?.targetId ?? args[2]
        const destination = freshEvent?.to ?? args[1]
        if (playerId(target) !== null) details.push(targetDetail(target))
        if (hexLabel(destination)) details.push(hexDetail(destination))
    } else if (move === 'chooseStart') {
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        if (previous?.G?.draft && !state.G?.draft) {
            const first = state.G.order[0]
            details.push({ kind: 'result', text: 'Final position assigned to P' + (first + 1) })
            details.push(hexDetail(state.G.players[first].cellPosition))
        }
    } else if (['quickManeuver', 'maneuver'].includes(move)) {
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        const landing = state.G?.players?.[player]?.cellPosition
        if (hexLabel(landing) && landing !== args[0]) details.push(hexDetail(landing, true))
    } else if (move === 'dropIn') {
        const classic = isClassicState(previous?.G, previous?.ctx)
        const combat = state.G?.combatVisualEvent
        const freshCombat = previous?.G && combat && Number.isInteger(combat.id) && combat.id > (previous.G.combatVisualEvent?.id ?? 0) &&
            String(combat.attackerId) === String(player) ? combat : null
        const result = freshCombat || state.G?.dropResult
        const target = result?.defenderId ?? args[2]
        if (playerId(target) !== null) details.push(targetDetail(target))
        if (hexLabel(args[0])) details.push(hexDetail(args[0]))
        if (classic && !freshCombat) {
            const before = previous.G.players[player], after = state.G.players[player]
            const opponentBefore = previous.G.players[target], opponentAfter = state.G.players[target]
            const ownLoss = before?.energy - after?.energy, targetLoss = opponentBefore?.energy - opponentAfter?.energy
            if (ownLoss > 0) details.push({ kind: 'energy', delta: -ownLoss, subject: 'own' })
            if (targetLoss > 0) details.push({ kind: 'energy', delta: -targetLoss, subject: 'target' })
        } else if (result && String(result.attackerId) === String(player)) {
            if (result.attackerLoss === 0 && result.defenderLoss === 0) details.push({ kind: 'result', text: 'Tie' })
            else {
                if (result.attackerLoss > 0) details.push({ kind: 'energy', delta: -result.attackerLoss, subject: 'own' })
                if (result.defenderLoss > 0) details.push({ kind: 'energy', delta: -result.defenderLoss, subject: 'target' })
            }
        }
        // Public combat events contain the ordered faces before any terrain effect.
        // Old local R1 snapshots can supply faces only for a demonstrably new roll.
        const oldRoll = !classic && previous?.G && result === state.G?.dropResult &&
            Number.isInteger(result?.id) && result.id > (previous.G.dropResult?.id ?? 0) &&
            String(result.attackerId) === String(player) ? result : null
        const recorded = freshCombat || oldRoll
        const attack = freshCombat ? freshCombat.attackerDice : oldRoll ? state.G.atkDices : null
        const defense = freshCombat ? freshCombat.defenderDice : oldRoll ? state.G.defDices : null
        const validDice = values => Array.isArray(values) && values.length > 0 &&
            values.length <= (classic ? 4 : 2) && values.every((n,i) => Number.isInteger(n) &&
                n >= (classic ? 0 : 1) && n <= (classic ? 5 : 6) && (!i || values[i-1] >= n))
        if (recorded && validDice(attack) && validDice(defense)) {
            const losses = [recorded.attackerLoss, recorded.defenderLoss]
            details.push({kind:'dice', attack:attack.slice(), defense:defense.slice(),
                ...(losses.every(n => Number.isInteger(n) && n >= 0 && n <= Math.min(attack.length, defense.length))
                    ? {attackerLoss:losses[0], defenderLoss:losses[1]} : {})})
        }
        if (recorded && previous?.G?.players && state.G?.players) {
            for (const id of [recorded.attackerId, recorded.defenderId]) {
                const before = previous.G.players[id], after = state.G.players[id]
                if (before && after && !isPublicFallen(before, previous.G.turn) && isPublicFallen(after, state.G.turn))
                    details.push({kind:'fall', playerId:playerId(id), text:'Fell off the board'})
            }
        }
    } else if (move === 'resolveSwap') {
        if (args[0] === true) {
            label = 'Swap positions'
            const target = previous?.G?.pendingSwap?.targetPlayerId
            if (playerId(target) !== null) details.push(targetDetail(target))
        } else if (args[0] === false) label = 'Stay'
    } else if (move === 'recover') {
        details.push({ kind: 'energy', delta: 1 })
    }
    const effects = terrainDetails(state, previous, player, move, args, cardName)
    if (effects.length) {
        const route = effects.find(effect => effect.name === 'Cyclone')
        if (['quickManeuver', 'maneuver'].includes(move)) {
            const from = previous.G.players[player].cellPosition
            if (hexLabel(from)) details.unshift({ kind: 'hex', id: from, landed: false, origin: true })
        }
        // A real redirect row supplies the landing, so do not repeat the landing badge.
        if (route) {
            const i = details.findIndex(detail => detail.kind === 'hex' && detail.landed)
            if (i >= 0) details.splice(i, 1)
        }
        details.push(...effects)
    }
    return { playerId: playerId(player), move, cardName, label, details }
}

function energyText(detail) {
    return (detail.delta < 0 ? '−' : '+') + Math.abs(detail.delta) + (detail.subject ? ' ' + detail.subject : '') + ' energy'
}

export function formatAction(action, activeCellIds) {
    const playerLabel = id => id == null ? '' : 'P' + (id + 1)
    const details = action.details.map(detail => {
        if (detail.kind === 'player') return playerLabel(detail.playerId)
        if (detail.kind === 'hex') return (detail.landed ? 'Landed ' : '') + 'Hex ' + hexNumber(detail.id, activeCellIds)
        if (detail.kind === 'energy') return energyText(detail)
        if (detail.kind === 'dice') return 'Attack dice ' + detail.attack.join(', ') + ' / Defense dice ' + detail.defense.join(', ')
        if (detail.kind === 'terrain') {
            const hex = id => 'Hex ' + hexNumber(id, activeCellIds)
            const subject = detail.playerId == null ? '' : 'P' + (detail.playerId + 1) + ' · '
            if (detail.name === 'Cyclone') return subject + 'Cyclone: redirected ' + hex(detail.from) + ' → ' + hex(detail.to)
            return subject + detail.name + ' · ' + hex(detail.id) + ' · ' + (detail.zeroLoss ? 'No additional energy loss' : detail.delta === 0 ? 'Energy full' : energyText(detail))
        }
        return (detail.playerId == null ? '' : 'P' + (detail.playerId + 1) + ' · ') + detail.text
    })
    return [playerLabel(action.playerId), action.label, ...details].filter(Boolean).join(' · ')
}

export function describe(state, previous) {
    return formatAction(describeAction(state, previous), state.G?.activeCellIds ?? previous?.G?.activeCellIds)
}

