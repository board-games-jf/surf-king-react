import React, { createContext, useContext, useState } from 'react'

const ReviewTheme = createContext(null)

export function ReviewThemeProvider({ theme, setTheme, children }) {
    return <ReviewTheme.Provider value={[theme === 'dark' ? 'dark' : 'light', setTheme]}>{children}</ReviewTheme.Provider>
}

// Keep preview primitives usable independently; Storybook supplies the shared
// global whenever they are mounted as a story.
export function useReviewTheme() {
    const shared = useContext(ReviewTheme)
    const local = useState('light')
    return shared || local
}
