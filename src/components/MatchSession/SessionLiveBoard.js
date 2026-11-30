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
    // Gameplay controls still query full engine state locally; Phase D must supply
    // authoritative legal queries before a scoped online view can be rendered safely.
    if (!state.G?.draft) throw new Error('Online gameplay presentation requires authoritative legal queries')
    return <SessionBoard {...presentation} session={session} state={state}
        expected={session.getSnapshot()} viewerState={state} />
}
