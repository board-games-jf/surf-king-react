import React from 'react'
import Board from '../Board/Board'
import DraftBoard from '../../pages/LocalPage/DraftBoard'

// The session supplies the viewer and command boundary; state must already be
// appropriate for that viewer. Neither this component nor the client is a privacy boundary.
export default function SessionBoard({ session, state, expected, viewerState, locked, preview, botTurn, controllers, botAction,
    terrainPlayback, viewMode, onViewModeChange, mapTools, fastBots }) {
    const viewerPlayerId = session.viewerSeat(viewerState, controllers)
    const readOnly = locked || session.canAct?.() === false
    const moves = session.movesFor(expected, controllers, readOnly)
    if (state.G.draft) return <DraftBoard G={state.G} moves={moves} readOnly={readOnly || preview || botTurn || typeof moves.chooseStart !== 'function'}
        preview={preview} controllers={controllers} />
    return <Board key={preview ? 'preview' : 'live'} {...state} moves={moves} botTurn={botTurn}
        controllers={controllers} botAction={preview ? null : botAction} terrainPlayback={terrainPlayback}
        viewMode={viewMode} onViewModeChange={onViewModeChange} viewerPlayerId={viewerPlayerId}
        mapTools={mapTools} fastBots={fastBots} sessionLocked={session.canAct ? readOnly : false} />
}
