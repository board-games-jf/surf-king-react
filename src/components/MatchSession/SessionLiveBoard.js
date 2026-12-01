import React, { useEffect, useReducer } from 'react'
import SessionBoard from './SessionBoard'

// For live sessions. Local history preview continues to use SessionBoard directly.
export default function SessionLiveBoard({ session, ...presentation }) {
    const [, refresh] = useReducer(value => value + 1, 0)
    useEffect(() => {
        const unsubscribe = session.subscribe(refresh)
        session.start()
        refresh()
        return () => { unsubscribe(); session.stop() }
    }, [session])
    const state = session.getPresentation()
    if (!state) return null
    const view = session.getSnapshot()
    // Normal gameplay is enabled only with the versioned R1 scoped contract.
    if (!state.G?.draft && !(view?.stage === 'gameplay' && view.protocolVersion === 1 &&
        state.G?.ruleset === 'R1' && Array.isArray(view.legalIntents))) throw new Error('Online gameplay presentation requires authoritative legal queries')
    return <SessionBoard {...presentation} session={session} state={state}
        expected={session.getSnapshot()} viewerState={state} />
}
