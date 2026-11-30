import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { setupStrategicDraftR1 } from '../../game/r1/SurfKingR1'
import { hexNumber } from '../../map/layout/hexNumber'
import { createOnlineSession } from './createOnlineSession'
import SessionLiveBoard from './SessionLiveBoard'

test('a scoped draft view renders the real draft and submits only an authorized intent', async () => {
    const full = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const G = { draft: full.draft, order: full.order, activeCellIds: full.activeCellIds,
        cells: full.cells.map(cell => ({ obstacle: cell.obstacle && { Name: cell.obstacle.Name } })),
        players: Object.fromEntries(Object.entries(full.players).map(([id, player]) => [id, { position: player.position, cellPosition: player.cellPosition }])) }
    const view = { revision: 1, viewerSeat: full.draft.remainingPlayers[0], connected: true,
        state: { G, ctx: {} }, moveNames: ['chooseStart'] }
    let update, resolve
    const source = { getView: () => view, subscribe: fn => { update = fn; return () => {} },
        submit: jest.fn(() => new Promise(done => { resolve = done })) }
    const session = createOnlineSession(source)
    render(<SessionLiveBoard session={session} controllers={['human', 'human', 'human']} />)
    const id = G.draft.available[0]
    const choice = screen.getByRole('button', { name: 'Hex ' + hexNumber(id, G.activeCellIds) })
    fireEvent.click(choice)
    expect(choice).toBeDisabled()
    await act(async () => { await Promise.resolve() })
    expect(source.submit).toHaveBeenCalledWith({ expectedRevision: 1, action: { type: 'chooseStart', args: [id] } })
    await act(async () => { update({ ...view, revision: 2, moveNames: [] }); resolve(); await Promise.resolve() })
    expect(choice).toBeDisabled()
    expect(source.submit).toHaveBeenCalledTimes(1)
})
