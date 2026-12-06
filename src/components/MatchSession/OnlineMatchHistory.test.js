import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import OnlineMatchHistory, { mergeHistoryPage } from './OnlineMatchHistory'
import { SurfboardHudContext } from '../Board/PlayerControlDock'

const event = revision => ({ revision, seat: 0, type: 'pass', round: 1 })
const page = (events, nextBeforeRevision, revision = events.at(-1)?.revision ?? 0) => ({ matchId: 'match', revision, events, nextBeforeRevision })

test('merge keeps older contiguous pages, deduplicates poll overlap and resets a gap', () => {
    const first = page([event(1), event(2), event(3)], null)
    const merged = mergeHistoryPage(first, page([event(3), event(4)], 3))
    expect(merged.events.map(e => e.revision)).toEqual([1, 2, 3, 4])
    expect(merged.nextBeforeRevision).toBeNull()
    const gap = page([event(6), event(7)], 6)
    expect(mergeHistoryPage(merged, gap)).toEqual(gap)
    expect(mergeHistoryPage(merged, first)).toEqual(merged)
})

test('loads authorized pages on opening and shows read-only shared rows with no restore controls', async () => {
    const loadPage = jest.fn(async cursor => cursor === null
        ? page([{ revision: 3, seat: 1, type: 'useCard', cardName: 'Jumping', round: 2, details: [] }], 3)
        : page([event(1), event(2)], null, 3))
    const props = { matchId: 'match', revision: 3, connected: true, loadPage, open: false, onOpenChange: jest.fn() }
    const { rerender } = render(<OnlineMatchHistory {...props}/>)
    expect(loadPage).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    expect(props.onOpenChange).toHaveBeenCalledWith(true)
    rerender(<OnlineMatchHistory {...props} open/>)
    expect(await screen.findByText('Round 2 · P2 · Play card: Jumping')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Load older actions' }))
    expect(await screen.findAllByText('Round 1 · P1 · Pass')).toHaveLength(2)
    expect(loadPage).toHaveBeenLastCalledWith(3)
    const list = screen.getByRole('list')
    expect(within(list).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play from here' })).not.toBeInTheDocument()
})

test('failed authorization clears old entries and retry requests current page', async () => {
    const loadPage = jest.fn().mockResolvedValueOnce(page([event(1)], null)).mockRejectedValueOnce(Error('ROOM_NOT_FOUND')).mockResolvedValueOnce(page([], null, 2))
    const props = { matchId: 'match', revision: 1, connected: true, loadPage, open: true, onOpenChange: jest.fn() }
    const { rerender } = render(<OnlineMatchHistory {...props}/>)
    expect(await screen.findByText('Round 1 · P1 · Pass')).toBeInTheDocument()
    rerender(<OnlineMatchHistory {...props} revision={2}/>)
    expect(await screen.findByRole('alert')).toHaveTextContent('History unavailable.')
    expect(screen.queryByText('Round 1 · P1 · Pass')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No actions yet.')).toBeInTheDocument()
})

test('refresh on a new observed revision retains older loaded rows without duplicates', async () => {
    const loadPage = jest.fn().mockResolvedValueOnce(page([event(2), event(3)], 2))
        .mockResolvedValueOnce(page([event(1)], null, 3))
        .mockResolvedValueOnce(page([event(3), { ...event(4), type: 'recover' }], 3))
    const props = { matchId: 'match', revision: 3, connected: true, loadPage, open: true, onOpenChange: jest.fn() }
    const { rerender } = render(<OnlineMatchHistory {...props}/>)
    expect(await screen.findAllByText('Round 1 · P1 · Pass')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Load older actions' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(3))
    rerender(<OnlineMatchHistory {...props} revision={4}/>)
    expect(await screen.findByText('Round 1 · P1 · Recover')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Load older actions' })).not.toBeInTheDocument()
})

test('expanded history keeps loaded rows and is read-only, Escape restores the corner', async () => {
    const loadPage = jest.fn(async () => page([event(1)], null))
    render(<OnlineMatchHistory matchId="match" revision={1} connected loadPage={loadPage} open onOpenChange={jest.fn()}/>)
    const row = await screen.findByText('Round 1 · P1 · Pass')
    fireEvent.click(screen.getByRole('button', { name: 'Expand history' }))
    const modal = screen.getByRole('dialog', { name: 'Match history' })
    expect(modal).toHaveAttribute('aria-modal', 'true')
    expect(modal).toHaveAttribute('data-history-layout', 'modal')
    expect(row).toBeInTheDocument()
    expect(within(modal).queryByRole('button', { name: 'Play from here' })).not.toBeInTheDocument()
    expect(loadPage).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(modal, { key: 'Escape' })
    expect(modal).toHaveAttribute('data-history-layout', 'corner')
    expect(modal).not.toHaveAttribute('aria-modal')
    expect(row).toBeInTheDocument()
    expect(loadPage).toHaveBeenCalledTimes(1)
})

test('online recorded and older dice outcomes share history without inventing lost data', async () => {
    const base={revision:1,seat:0,type:'dropIn',round:2,details:[{kind:'player',playerId:1},{kind:'dice',attack:[6,2],defense:[5,3]}]}
    const current={...base,revision:2,details:[base.details[0],{...base.details[1],attackerLoss:1,defenderLoss:1}]}
    const props={matchId:'match',revision:2,connected:true,loadPage:async()=>page([base,current],null),open:true,onOpenChange:jest.fn()}
    const {container}=render(<SurfboardHudContext.Provider value={true}><OnlineMatchHistory {...props}/></SurfboardHudContext.Provider>)
    await waitFor(()=>expect(container.querySelectorAll('.sk-dice-comparison')).toHaveLength(2))
    expect(container.querySelectorAll('.sk-dice-mark[data-outcome="win"]')).toHaveLength(2)
    expect(container.querySelectorAll('.r1-die[data-outcome="unknown"]')).toHaveLength(4)
})
