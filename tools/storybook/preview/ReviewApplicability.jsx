import React from 'react'
import { useReviewMode } from './ReviewTheme'
import { Panel, Shell } from './CoastalComponents'

// Developer-only explanation, never an invented game state or silently
// substituted edition. A compatible toolbar choice restores the scenario.
export default function ReviewApplicability({ editions, children }) {
    const { edition } = useReviewMode()
    if (editions.includes(edition)) return children
    return <Shell><main className="sk-next-content"><Panel>
        <h1>Scenario not applicable</h1>
        <p>This state uses rules specific to {editions.map(e => e === 'classic' ? 'Classic' : e === 'fixed' ? 'Fixed' : 'Dynamic').join(' / ')}.
            Choose a compatible game mode in the Storybook toolbar.</p>
    </Panel></main></Shell>
}
