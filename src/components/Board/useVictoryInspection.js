import { useRef, useState } from 'react'

// Presentation state belongs to the mounted session, never the game engine.
export function useVictoryInspection() {
    const [inspected, setInspected] = useState(null)
    const celebrated = useRef(new Set())
    return {
        isInspecting: key => key != null && inspected === key,
        inspect: key => setInspected(key),
        reopen: () => setInspected(null),
        claimFireworks: key => {
            if (celebrated.current.has(key)) return false
            celebrated.current.add(key)
            return true
        },
    }
}
