import React from 'react'
import './coastalDirection.css'
import './coastalGameplay.css'

// Theme scopes visual review only. Never key the child by theme.
export default function CoastalGameSurface({ theme = 'light', children }) {
    return <div className="sk-next-match" data-theme={theme}>{children}</div>
}
