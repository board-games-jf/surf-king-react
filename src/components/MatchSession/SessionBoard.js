import React from 'react'
import Board from '../Board/Board'
import DraftBoard from '../../pages/LocalPage/DraftBoard'

// Presentation only: callers provide the viewer-scoped state and permitted moves.
export default function SessionBoard({ state, moves, preview, botTurn, controllers, botAction,
    terrainPlayback, viewMode, onViewModeChange, viewerPlayerId, mapTools, fastBots }) {
    if (state.G.draft) return <DraftBoard G={state.G} moves={moves} readOnly={preview || botTurn}
        preview={preview} controllers={controllers} />
    return <Board key={preview ? 'preview' : 'live'} {...state} moves={moves} botTurn={botTurn}
        controllers={controllers} botAction={preview ? null : botAction} terrainPlayback={terrainPlayback}
        viewMode={viewMode} onViewModeChange={onViewModeChange} viewerPlayerId={viewerPlayerId}
        mapTools={mapTools} fastBots={fastBots} />
}
