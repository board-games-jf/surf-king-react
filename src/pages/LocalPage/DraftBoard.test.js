import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import DraftBoard from './DraftBoard'
import { BotHudContext } from '../../components/Board/BotHud'
import { setupStrategicDraftR1 } from '../../game/r1/SurfKingR1'
import { hexNumber } from '../../map/layout/hexNumber'

test('available positions use display numbers and send stable IDs; preview disables choice', () => {
    const G = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooseStart = jest.fn()
    const id = G.draft.available[0]
    const name = 'Hex ' + hexNumber(id, G.activeCellIds)
    const { rerender } = render(<DraftBoard G={G} moves={{ chooseStart }}/>)
    fireEvent.click(screen.getByRole('button', { name }))
    expect(chooseStart).toHaveBeenCalledWith(id)
    rerender(<DraftBoard G={G} moves={{ chooseStart }} readOnly/>)
    expect(screen.getByRole('button', { name })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name }))
    expect(chooseStart).toHaveBeenCalledTimes(1)
})

test('draft integrates bot status and controls without claiming live bots are history previews', () => {
    const G = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooser = G.draft.remainingPlayers[0]
    const controllers = ['human', 'human', 'human']
    controllers[chooser] = 'hard'
    const togglePaused = jest.fn()
    render(<BotHudContext.Provider value={{ activePlayerId: chooser, status: 'Thinking...', paused: false, fast: false, togglePaused }}>
        <DraftBoard G={G} moves={{ chooseStart: jest.fn() }} controllers={controllers} readOnly preview={false}/>
    </BotHudContext.Provider>)
    expect(screen.getByRole('status')).toHaveTextContent('Thinking...')
    expect(screen.queryByText(/Historical preview/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Hex / })[0]).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Pause bots' }))
    expect(togglePaused).toHaveBeenCalledTimes(1)
})
