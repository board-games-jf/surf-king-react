import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import SessionLiveBoard from './SessionLiveBoard'
import { MatchChromeContext } from '../Board/MatchUtilities'
import { createOnlineSession } from './createOnlineSession'

jest.mock('./SessionBoard', () => function MockSessionBoard({ locked, state, viewMode, onViewModeChange }) {
    return <><output data-testid="final-board">{String(locked)}:{state.G.winner}:{viewMode}</output>
        <button onClick={() => onViewModeChange('3d')}>Switch view</button></>
})

function client(viewerSeat) {
    const state = {
        G: { ruleset: 'R1', winner: 1, winnerReason: 'dominion', deckCount: 0,
            players: { 0: { handCount: 0, ...(viewerSeat === 0 ? { hand: [] } : {}) },
                1: { handCount: 0, ...(viewerSeat === 1 ? { hand: [] } : {}) } } },
        ctx: { gameover: { winner: 1 } },
    }
    const view = { id: 'terminal-match', revision: 42, viewerSeat, protocolVersion: 1,
        stage: 'gameplay', connected: true, moveNames: [], legalIntents: [], state }
    let receive
    const submit = jest.fn()
    const session = createOnlineSession({
        getView: () => view, subscribe: listener => { receive = listener; return () => {} }, submit,
    })
    return { session, submit, poll: () => receive({ ...view }) }
}

test('winner and loser receive persistent result and automatic fireworks, and inspection is local', () => {
    const winner = client(1), loser = client(0)
    const { container } = render(<>
        <section aria-label="Winner"><SessionLiveBoard session={winner.session} viewMode="2d"/></section>
        <section aria-label="Loser"><SessionLiveBoard session={loser.session} viewMode="2d"/></section>
    </>)
    const a = within(screen.getByRole('region', { name: 'Winner' }))
    const b = within(screen.getByRole('region', { name: 'Loser' }))
    for (const viewer of [a, b]) {
        expect(viewer.getByText('Player 2 wins!')).toBeInTheDocument()
        expect(viewer.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    }
    act(() => { winner.poll(); loser.poll() })
    expect(container.querySelectorAll('[data-testid="victory-firework-burst"]')).toHaveLength(2)
    fireEvent.click(b.getByRole('button', { name: 'Back to board' }))
    expect(b.getByTestId('final-board')).toHaveTextContent('true:1:2d')
    expect(a.getByText('Player 2 wins!')).toBeInTheDocument()
    fireEvent.click(b.getByRole('button', { name: 'View result' }))
    expect(b.queryByTestId('victory-firework-burst')).not.toBeInTheDocument()
    fireEvent.click(b.getByRole('button', { name: 'Launch fireworks' }))
    expect(b.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    expect(winner.submit).not.toHaveBeenCalled()
    expect(loser.submit).not.toHaveBeenCalled()
})

test('both terminal viewers can inspect the same read-only history after returning to the board', async () => {
    const winner = client(1), loser = client(0)
    const loadPage = jest.fn(async () => ({ matchId: 'terminal-match', revision: 42, nextBeforeRevision: null,
        events: [{ revision: 42, seat: 1, type: 'quickManeuver', round: 4, details: [] }] }))
    render(<>
        <section aria-label="Winner"><SessionLiveBoard session={winner.session} viewMode="2d" history={{ connected: true, loadPage }}/></section>
        <section aria-label="Loser"><SessionLiveBoard session={loser.session} viewMode="3d" history={{ connected: true, loadPage }}/></section>
    </>)
    expect(loadPage).not.toHaveBeenCalled()
    for (const name of ['Winner', 'Loser']) {
        const viewer = within(screen.getByRole('region', { name }))
        fireEvent.click(viewer.getByRole('button', { name: 'Back to board' }))
        fireEvent.click(viewer.getByRole('button', { name: 'History' }))
        expect(await viewer.findByText('Round 4 · P2 · Move')).toBeInTheDocument()
        expect(viewer.queryByRole('button', { name: 'Play from here' })).not.toBeInTheDocument()
        expect(viewer.getByTestId('final-board')).toHaveTextContent('true:1')
    }
    expect(loadPage).toHaveBeenCalledTimes(2)
    expect(winner.submit).not.toHaveBeenCalled()
    expect(loser.submit).not.toHaveBeenCalled()
})


test('rematch controls respect room capabilities, labels and connection lock in the shared victory screen', () => {
    const winner = client(1), loser = client(0)
    const play = jest.fn(), join = jest.fn()
    const { rerender } = render(<>
        <section aria-label="Host"><SessionLiveBoard session={winner.session} viewMode="2d" onPlayAgain={play}/></section>
        <section aria-label="Guest"><SessionLiveBoard session={loser.session} viewMode="2d"/></section>
    </>)
    const a = within(screen.getByRole('region', { name: 'Host' }))
    const b = within(screen.getByRole('region', { name: 'Guest' }))
    expect(b.queryByRole('button', { name: 'Play again' })).not.toBeInTheDocument()
    fireEvent.click(a.getByRole('button', { name: 'Play again' }))
    expect(play).toHaveBeenCalledTimes(1)
    rerender(<>
        <section aria-label="Host"><SessionLiveBoard session={winner.session} viewMode="2d" onPlayAgain={play} locked/></section>
        <section aria-label="Guest"><SessionLiveBoard session={loser.session} viewMode="2d" onPlayAgain={join} playAgainLabel="Join rematch"/></section>
    </>)
    expect(a.getByRole('button', { name: 'Play again' })).toBeDisabled()
    fireEvent.click(b.getByRole('button', { name: 'Join rematch' }))
    expect(join).toHaveBeenCalledTimes(1)
    expect(winner.submit).not.toHaveBeenCalled()
    expect(loser.submit).not.toHaveBeenCalled()
})

test('online result keeps session settings and notices reachable without external navigation', () => {
    const { session, submit } = client(1)
    const refresh = jest.fn()
    render(<MatchChromeContext.Provider value={{
        settings: <button onClick={refresh}>Refresh match</button>,
        feedback: <p role="status">Waiting for rematch</p>,
    }}><SessionLiveBoard session={session} viewMode="2d"/></MatchChromeContext.Provider>)
    expect(screen.getByText('Waiting for rematch')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refresh match' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh match' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(submit).not.toHaveBeenCalled()
})
