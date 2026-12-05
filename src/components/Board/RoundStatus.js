import React from 'react'
import { editionRoundOrder } from '../../game/editionPresentation'
import { getRoundHudProgress } from './r1HudState'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { FeedbackIcon } from './r1FeedbackVisuals'

// Shared round progress: presentation uses the edition's actual initiative.
export default function RoundStatus({ G, ctx }) {
    const roundOrder = editionRoundOrder(G, ctx)
    const roundProgress = getRoundHudProgress(roundOrder)
    return (
        <header className="r1-hud-brand r1-glass" aria-label="Round status">
            <div className="r1-round-heading">
                <span className="r1-brand-wave" aria-hidden="true">
                    <FeedbackIcon kind="wave" />
                </span>
                <span>{G.format && <span className="sk-round-format">{G.format} · </span>}ROUND</span>
                <strong>{String(G.turn).padStart(2, '0')}</strong>
            </div>
            <div className="r1-round-progress-label">
                <span>Turn order</span>
                <strong>{roundProgress.current}/{roundProgress.total}</strong>
            </div>
            <div
                className="r1-round-segments"
                role="progressbar"
                aria-label="Completed turns this round"
                aria-valuemin={0}
                aria-valuemax={roundProgress.total}
                aria-valuenow={roundProgress.completed}
            >
                {roundOrder.map(({ id, status }) => (
                    <span key={id} data-status={status} style={{ '--sk-round-player-color': PLAYER_BOARD_COLORS[Number(id) % PLAYER_BOARD_COLORS.length] }} aria-hidden="true" />
                ))}
            </div>
        </header>
    )
}
