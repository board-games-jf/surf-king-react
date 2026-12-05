import React, { createContext, useContext, useState } from 'react'

const ReviewTheme = createContext(null)
const ReviewMode = createContext({ mode: 'dynamic', edition: 'dynamic', view: '3d' })

export function ReviewThemeProvider({ theme, setTheme, mode, view, children }) {
    const selectedMode = ['dynamic', 'fixed', 'classic', 'draft'].includes(mode) ? mode : 'dynamic'
    // Draft differs during starting-position setup. Isolated post-setup
    // patterns share Dynamic Random's real R1 rules and seeded fixture.
    const settings = { mode: selectedMode, edition: selectedMode === 'draft' ? 'dynamic' : selectedMode,
        view: view === '2d' ? '2d' : '3d' }
    return <ReviewMode.Provider value={settings}>
        <ReviewTheme.Provider value={[theme === 'dark' ? 'dark' : 'light', setTheme]}>{children}</ReviewTheme.Provider>
    </ReviewMode.Provider>
}

// Keep preview primitives usable independently; Storybook supplies the shared
// global whenever they are mounted as a story.
export function useReviewTheme() {
    const shared = useContext(ReviewTheme)
    const local = useState('light')
    return shared || local
}

export function useReviewMode() { return useContext(ReviewMode) }
