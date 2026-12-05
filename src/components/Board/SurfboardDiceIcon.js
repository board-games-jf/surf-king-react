import React from 'react'
import diceCommandArt from '../../assets/cards/r1/dice-command-reference.webp'
import './SurfboardDiceIcon.css'

// Preserve the approved painted die. The original source has four pips on
// both the top and right faces; complete its visible faces to 4, 2 and 6.
// Opposite faces of a standard six-sided die sum to seven.
export default function SurfboardDiceIcon() {
    return <span className="r1-feedback-icon sk-surfboard-die" aria-hidden="true">
        <img src={diceCommandArt} alt="" draggable={false}/>
        <svg className="sk-surfboard-die-pips" viewBox="0 0 80 85" focusable="false" aria-hidden="true">
            <g fill="#0c7780">
                <ellipse cx="30" cy="50" rx="4" ry="5.6" transform="rotate(-27 30 50)"/>
                <ellipse cx="52" cy="59" rx="3.7" ry="5.3" transform="rotate(28 52 59)"/>
                <ellipse cx="66" cy="49" rx="3.7" ry="5.3" transform="rotate(28 66 49)"/>
            </g>
        </svg>
    </span>
}
