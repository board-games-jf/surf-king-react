import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import MatchSetup from './MatchSetup'

test('default Duel starts only on Play', () => {
    const play = jest.fn()
    render(<MatchSetup onPlay={play}/>)
    expect(screen.getByRole('button', { name: '7 players' })).toBeDisabled()
    expect(play).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Play$/ }))
    expect(play).toHaveBeenCalledWith({ numPlayers: 2, ruleset: 'adaptive', positions: 'random' })
})

test('mode limits, draft resource summary and selected configuration stay in sync', () => {
    const play = jest.fn()
    render(<MatchSetup onPlay={play}/>)
    fireEvent.click(screen.getByRole('button', { name: /Competition/ }))
    const summary = screen.getByRole('region', { name: 'Match summary' })
    const last = () => within(summary).getByRole('row', { name: /3rd/ })
    expect(within(last()).getByLabelText('3 energy')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Strategic Draft Experimental/ }))
    expect(within(last()).getByLabelText('2 energy')).toBeInTheDocument()
    expect(within(last()).getByLabelText('3 cards')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Dominion/ }))
    fireEvent.click(screen.getByRole('button', { name: '7 players' }))
    expect(within(summary).getByText('64')).toBeInTheDocument()
    expect(within(summary).getByText(/First to reach the beach wins/)).toHaveTextContent('last surfer standing')
    expect(within(summary).getByText(/17 cards dealt · 47 in the draw pile/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Play$/ }))
    expect(play).toHaveBeenCalledWith({ numPlayers: 7, ruleset: 'adaptive', positions: 'draft' })
})

test('legacy version preserves player choice and does not enable draft', () => {
    const play = jest.fn()
    render(<MatchSetup onPlay={play}/>)
    fireEvent.click(screen.getByText('Legacy Rules'))
    fireEvent.click(screen.getByRole('button', { name: 'Original rules' }))
    fireEvent.click(screen.getByRole('button', { name: '5 players' }))
    fireEvent.click(screen.getByRole('button', { name: /Play$/ }))
    expect(play).toHaveBeenCalledWith({ numPlayers: 5, ruleset: 'legacy', positions: 'random' })
})
