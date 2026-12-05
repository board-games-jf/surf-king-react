import React, { createContext } from 'react'

export const RosterExpandedContext = createContext(true)

// Player HUD owns only player presentation. Its parent owns disclosure
// and composes independent match status and utilities.
export default function PlayerHud({ players, expanded = true, listId }) {
    return <div id={listId} className="sk-player-hud-list">
        <RosterExpandedContext.Provider value={expanded}>{players}</RosterExpandedContext.Provider>
    </div>
}
