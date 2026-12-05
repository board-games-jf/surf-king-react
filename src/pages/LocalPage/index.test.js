import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import LocalPage from './index'
import { LOCAL_MATCH_KEY } from './localMatchStorage'

beforeEach(() => localStorage.removeItem(LOCAL_MATCH_KEY))
afterEach(() => jest.restoreAllMocks())

jest.mock('./MatchSetup', () => function Setup({ onPlay }) {
    return <button onClick={() => onPlay({ numPlayers: 4, ruleset: 'adaptive', positions: 'random', controllers: ['human', 'medium', 'easy', 'hard'] })}>Choose match</button>
})
jest.mock('./LocalHistoryGame', () => function Session({ numPlayers, controllers, initialViewMode, onPlayAgain, onLeave }) {
    const React = require('react')
    const [moves, setMoves] = React.useState(0)
    return <><output>{numPlayers}:{controllers.join(',')}:{initialViewMode}:{moves}</output>
        <button onClick={() => setMoves(moves + 1)}>Move</button>
        <button onClick={() => onPlayAgain('2d')}>Play again</button>
        <button onClick={onLeave}>Leave room</button></>
})

test('rematch remounts the session with the same setup and current renderer; leave returns to setup', () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true)
    render(<LocalPage/>)
    fireEvent.click(screen.getByText('Choose match'))
    expect(screen.getByText('4:human,medium,easy,hard:3d:0').closest('.sk-next-match')).not.toBeNull()
    fireEvent.click(screen.getByText('Move'))
    expect(screen.getByText('4:human,medium,easy,hard:3d:1')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Play again'))
    expect(screen.getByText('4:human,medium,easy,hard:2d:0')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Leave room'))
    expect(screen.getByText('Choose match')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Choose match'))
    expect(screen.getByText('4:human,medium,easy,hard:3d:0')).toBeInTheDocument()
})

test('unreadable save is retained until explicitly confirmed', () => {
    localStorage.setItem(LOCAL_MATCH_KEY, '{bad')
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false)
    render(<LocalPage/>)
    expect(screen.getByText('Local match recovery')).toBeInTheDocument()
    expect(screen.queryByText('Choose match')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Discard saved match' }))
    expect(localStorage.getItem(LOCAL_MATCH_KEY)).toBe('{bad')
    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Discard saved match' }))
    expect(localStorage.getItem(LOCAL_MATCH_KEY)).toBeNull()
    expect(screen.getByText('Choose match')).toBeInTheDocument()
})
