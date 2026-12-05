import React from 'react'
import Chevron from '../Icons/Chevron'
import PlayerIcon from './PlayerIcon'

export default function MatchStatus({ G, ctx, round, expanded, onToggle, listId }) {
    const current = G?.players?.[ctx?.currentPlayer]
    const playerCount = Object.keys(G?.players || {}).length
    const toggleLabel = expanded ? 'Minimize players' : 'Restore players'
    return <div className="sk-match-status" data-has-round={Boolean(round)}>
        {round}
                    <button className="sk-roster-toggle" type="button" aria-expanded={expanded} aria-controls={listId || undefined}
                        aria-label={toggleLabel + (current ? ', current Player ' + (current.position + 1) : '')}
                        title={toggleLabel} onClick={onToggle}>
                        {!expanded && current && <PlayerIcon playerId={Number(current.position)} variant="sk-roster-current-avatar"/>}
                        <svg hidden className="sk-roster-players-icon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                            <circle cx="12" cy="7" r="3.5"/><circle cx="4.5" cy="9" r="2.5"/><circle cx="19.5" cy="9" r="2.5"/>
                            <path d="M6 20v-3.5a6 6 0 0 1 12 0V20ZM0 18v-3a4.5 4.5 0 0 1 6-4.2A8 8 0 0 0 4 18ZM24 18h-4a8 8 0 0 0-2-7.2 4.5 4.5 0 0 1 6 4.2Z"/>
                        </svg>
                        <strong><span>Players</span>{playerCount > 0 && <><span className="sk-roster-separator"> · </span><span className="sk-roster-count">{playerCount}</span></>}</strong>
                        <Chevron direction={expanded ? 'up' : 'down'}/>
                    </button>

    </div>
}
