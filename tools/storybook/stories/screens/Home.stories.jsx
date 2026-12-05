import React from 'react'
import Home from '../../preview/CoastalHome'
import { playerScreenDocs } from '../../fixtures/playerScreenDocs'
export default { title: 'Screens/Home', parameters: playerScreenDocs, argTypes: { onGameAction: { action: 'game action' } } }
export const HomeScreen = { name: 'Public home', render: args => <Home onGameAction={args.onGameAction}/> }
export const DevelopmentHome = { name: 'Development home', render: args => <Home development onGameAction={args.onGameAction}/> }

// Review the generated footage in the real shared Home, not a duplicate screen.
async function requireIllustratedMedia() {
    // Storybook review must never silently pass with the original scenery.
    const expected = [
        ['beach-day.mp4', 'video/mp4'], ['beach-dusk.mp4', 'video/mp4'],
        ['beach-day.webp', 'image/webp'], ['beach-dusk.webp', 'image/webp'],
    ]
    const missing = (await Promise.all(expected.map(async ([name, mime]) => {
        try {
            const response = await fetch('/scenery/' + name, { method: 'HEAD' })
            return response.ok && response.headers.get('content-type')?.includes(mime) ? null : name
        } catch {
            return name
        }
    }))).filter(Boolean)
    if (missing.length) {
        throw new Error('Illustrated scenery review is blocked: missing media in public/scenery: ' + missing.join(', ') + '. See issue #220. The default Home is unchanged.')
    }
    return {}
}
export const IllustratedHome = {
    name: 'Illustrated scenery (review)',
    loaders: [requireIllustratedMedia],
    render: args => <Home illustratedScenery onGameAction={args.onGameAction}/>,
}
