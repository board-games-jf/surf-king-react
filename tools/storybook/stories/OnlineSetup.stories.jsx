import React from 'react'
import Home from './CoastalHome'
import { playerScreenDocs } from './playerScreenDocs'
export default { title: 'Screens/Online/Match setup', parameters: playerScreenDocs, argTypes: { onGameAction: { action: 'game action' } } }
export const OnlineSetup = { name: 'Configure participants', render: args => <Home onGameAction={args.onGameAction} initialIdentity={{ nickname: 'Alex', guest: false, avatar: 'google' }}/> }
