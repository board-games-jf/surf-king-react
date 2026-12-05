import React from 'react'
import Home from '../../preview/CoastalHome'
import { playerScreenDocs } from '../../fixtures/playerScreenDocs'
export default { title: 'Journeys/Online entry', parameters: playerScreenDocs, argTypes: { onGameAction: { action: 'game action' } } }
export const OnlineIdentity = { name: 'New player', render: args => <Home onGameAction={args.onGameAction}/> }
export const ReturningPlayer = { name: 'Returning player', render: args => <Home onGameAction={args.onGameAction} initialIdentity={{ nickname: 'Alex', guest: false, avatar: 'google', hasMatch: true }}/> }
