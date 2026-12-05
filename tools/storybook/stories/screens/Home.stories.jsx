import React from 'react'
import Home from '../../preview/CoastalHome'
import { playerScreenDocs } from '../../fixtures/playerScreenDocs'
export default { title: 'Screens/Home', parameters: playerScreenDocs, argTypes: { onGameAction: { action: 'game action' } } }
export const HomeScreen = { name: 'Public home', render: args => <Home onGameAction={args.onGameAction}/> }
export const DevelopmentHome = { name: 'Development home', render: args => <Home development onGameAction={args.onGameAction}/> }

// Review the generated footage in the real shared Home, not a duplicate screen.
export const IllustratedHome = { name: 'Illustrated scenery (review)', render: args => <Home illustratedScenery onGameAction={args.onGameAction}/> }
