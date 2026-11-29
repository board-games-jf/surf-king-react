import React from 'react'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { DICE_ROLL_MS } from '../../game/actionPresentationTiming'
import { diceFaceTurn } from './diceTrayModel'
import './DiceTray.css'

const faces = ['front', 'top', 'right', 'left', 'bottom', 'back']
const pips = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]

function Die({ value, classic, color, index, side, rolling }) {
    return <div className="sk-table-die" data-rolling={rolling} style={{
        '--die-color': color, '--die-launch': (side * (75 - index * 10)) + 'px',
        '--die-depth': (index % 2 ? 12 : -8) + 'px', '--die-delay': (index * 24) + 'ms',
        '--die-spin': (side * (540 + index * 180)) + 'deg',
        '--die-final': diceFaceTurn(value, classic), '--die-roll-ms': (DICE_ROLL_MS - index * 24) + 'ms',
    }}>
        <div className="sk-die-shadow"/>
        <div className="sk-die-flight"><div className="sk-die-cube">
            {faces.map((face, i) => <div key={face} className={'sk-die-face sk-die-' + face}>
                {Array.from({ length: 9 }, (_, pip) => <i key={pip} data-pip={pips[classic ? i : i + 1].includes(pip)}/>)}
            </div>)}
        </div></div>
        {!rolling && <span className="sk-die-value">{value}</span>}
    </div>
}

// Same screen-space 3D CSS geometry in both views; no extra GPU renderer.
export default function DiceTray({ model }) {
    if (!model) return null
    const { attackerId, defenderId, attackerDice, defenderDice, rolling, classic } = model
    return <div className="sk-table-dice" data-rolling={rolling} data-many={Math.max(attackerDice.length, defenderDice.length) > 2}
        role={rolling ? undefined : 'status'} aria-label={rolling ? undefined : 'Settled dice: Player ' + (attackerId + 1) + ': ' + attackerDice.join(', ') + '; Player ' + (defenderId + 1) + ': ' + defenderDice.join(', ')}
        aria-hidden={rolling ? true : undefined}>
        {[{id: attackerId, dice: attackerDice, side: -1, label: 'Attack'}, {id: defenderId, dice: defenderDice, side: 1, label: 'Defense'}].map(({id, dice, side, label}) =>
            <div key={label} className="sk-dice-team" style={{'--team-color': PLAYER_BOARD_COLORS[id]}}>
                <small><b>Player {id + 1}</b> · {label}</small>
                <div className="sk-dice-row">{dice.map((value, index) => <Die key={index} value={value} classic={classic}
                    color={PLAYER_BOARD_COLORS[id]} index={index} side={side} rolling={rolling}/>)}</div>
            </div>
        )}
        <span className="sk-dice-vs" aria-hidden="true">VS</span>
    </div>
}
