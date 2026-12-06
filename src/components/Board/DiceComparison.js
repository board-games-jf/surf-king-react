import React from 'react'
import DiceFace from './DiceFace'
import PlayerIcon from './PlayerIcon'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { getDicePairs, dieOutcome } from './diceCombatPairs'
import { visualText } from './r1FeedbackVisuals'
import './DiceComparison.css'

// The same non-interactive layout fits history buttons, rules and the result dock.
// Header slots let R1 retain its existing energy and fall presentation.
export default function DiceComparison({ attackDice = [], defenseDice = [], result, attackerId, defenderId,
    density = 'compact', renderHeader, sideLabel, hasLoss = false }) {
    const pairs = getDicePairs(attackDice, defenseDice, result)
    const roles = ['attacker', 'defender']
    const ids = [attackerId, defenderId]
    const hasIdentity = ids.some(id => Number.isInteger(id))
    const losses = [result?.attackerLoss, result?.defenderLoss]
    const showLoss = losses.every(n => Number.isInteger(n) && n >= 0)
    const describe = pair => {
        const a = pair.attack == null ? visualText('noAttackerDie') : visualText('attacker') + ' ' + pair.attack
        const d = pair.defense == null ? visualText('noDefenderDie') : visualText('defenderLower') + ' ' + pair.defense
        const outcome = pair.result === 'loss' && pair.tied ? visualText('diceTieLoss') :
            visualText({ win:'diceDefenderLoss', loss:'diceAttackerLoss', tie:'diceFreeTie', unpaired:'diceUnpaired', unknown:'diceUnknown' }[pair.result])
        return a + ', ' + d + ', ' + outcome
    }
    return <span className="sk-dice-comparison r1-result-duel" data-density={density} data-has-loss={hasLoss} data-has-players={hasIdentity}>
        {roles.map((role, i) => {
            const id = ids[i], attacker = i === 0
            return <span className="r1-dice-side sk-dice-column" key={role} data-role={role}
                aria-label={sideLabel ? sideLabel(attacker) : visualText(role)}
                style={{ '--dice-player': PLAYER_BOARD_COLORS[id] || (attacker ? PLAYER_BOARD_COLORS[0] : PLAYER_BOARD_COLORS[2]) }}>
                {renderHeader ? renderHeader(attacker) : <span className="sk-dice-heading" data-has-loss={showLoss}>
                    {Number.isInteger(id) && <PlayerIcon playerId={id}/>}
                    <span>{visualText(role)}</span>
                    {showLoss && <span className="sk-dice-loss">{visualText('diceLost',{n:losses[i]})}</span>}
                </span>}
                {pairs.map((pair, j) => <span key={j} className="r1-result-die-row sk-dice-row" data-result={pair.result}
                    data-won={dieOutcome(pair, attacker) === 'win'}>
                    <DiceFace value={attacker ? pair.attack : pair.defense} outcome={dieOutcome(pair, attacker)}/>
                </span>)}
            </span>
        })}
        <span className="r1-result-comparisons sk-dice-column">
            {renderHeader ? <><span className="r1-result-identity" aria-hidden="true"/>{hasLoss && <span className="r1-result-consequence" aria-hidden="true"/>}</> :
                <span className="sk-dice-heading" data-has-loss={showLoss} aria-hidden="true"/>}
            {pairs.map((pair,i) => <span key={i} className="r1-result-die-row sk-dice-row" data-dice-pair={i+1} data-result={pair.result}
                role="img" aria-label={describe(pair)}>
                <span className="sk-dice-operator" aria-hidden="true">{pair.result === 'unpaired' ? '' : pair.tied ? '=' : pair.attack > pair.defense ? '>' : '<'}</span>
            </span>)}
        </span>
    </span>
}
