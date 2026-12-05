import React from 'react'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import './R1Hud.css'

// WCAG relative luminance: choose a legible numeral independently of theme.
// Keep the authoritative player color unchanged across map and HUD.
export function playerIconInk(color) {
    const channels = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255)
        .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    const luminance = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
    return (luminance + .05) / .05 >= 1.05 / (luminance + .05) ? '#000000' : '#ffffff'
}

export default function PlayerIcon({ playerId, variant = '', portrait = false, children }) {
    const color = PLAYER_BOARD_COLORS[playerId % PLAYER_BOARD_COLORS.length]
    return (
        <span
            className={'r1-player-avatar' + (variant ? ' ' + variant : '')}
            aria-hidden="true"
            style={{ '--r1-player-color': color, '--r1-player-ink': playerIconInk(color) }}
        >
            {portrait ? <><span hidden className="sk-player-portrait" data-seat={playerId}/><span className="sk-player-number">{playerId + 1}</span>{children}</> : playerId + 1}
        </span>
    )
}
