import React from 'react'
import { render } from '@testing-library/react'
import PlayerIcon, { playerIconInk } from './PlayerIcon'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'

function luminance(hex) {
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
}
test.each(PLAYER_BOARD_COLORS.map((color, seat) => [seat, color]))(
    'seat %i preserves identity color %s and a contrast-safe numeral', (seat, color) => {
        const { container } = render(<PlayerIcon playerId={seat}/>)
        const avatar = container.firstChild
        const ink = playerIconInk(color)
        expect(avatar).toHaveTextContent(String(seat + 1))
        expect(avatar.style.getPropertyValue('--r1-player-color')).toBe(color)
        expect(avatar.style.getPropertyValue('--r1-player-ink')).toBe(ink)
        const a = luminance(color), b = luminance(ink)
        expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toBeGreaterThanOrEqual(4.5)
    }
)
