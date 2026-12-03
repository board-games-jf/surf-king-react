import React from 'react'
import { useReviewTheme } from './ReviewTheme'
import './coastalDirection.css'
import './coastalGameplay.css'
import './coastalHud.css'

// Theme scopes visual review only. Never key the child by theme.
export default function CoastalGameSurface({ children }) {
    const [theme] = useReviewTheme()
    return <div className="sk-next-match" data-theme={theme}>{children}</div>
}
