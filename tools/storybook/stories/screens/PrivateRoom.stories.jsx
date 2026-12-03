import React from 'react'
import Home from '../../preview/CoastalHome'
import { playerScreenDocs } from '../../fixtures/playerScreenDocs'
export default { title: 'Screens/Online/Private room', parameters: playerScreenDocs, argTypes: { onGameAction: { action: 'game action' } } }
const renderRoom = args => <Home key={args.scenario} initialLobby={args.scenario} initialIdentity={{ nickname: args.scenario === 'member' ? 'Kai' : 'Alex', guest: false, avatar: 'google' }} onGameAction={args.onGameAction}/>
export const PrivateRoom = { name: 'Waiting', args: { scenario: 'waiting' }, argTypes: { scenario: { control: 'select', options: ['waiting', 'ready', 'member', 'reconnecting', 'rematch'] } }, render: renderRoom }
export const Ready = { args: { scenario: 'ready' }, render: renderRoom }
export const Member = { args: { scenario: 'member' }, render: renderRoom }
export const Reconnecting = { args: { scenario: 'reconnecting' }, render: renderRoom }
export const Rematch = { args: { scenario: 'rematch' }, render: renderRoom }
