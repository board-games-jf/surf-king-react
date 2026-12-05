import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import MatchVictory, { ResultReopen } from './MatchVictory'
import { SurfboardHudContext } from './PlayerControlDock'
import intl from 'react-intl-universal'
import en from '../../../public/locales/en.json'
import fr from '../../../public/locales/fr.json'
import { saveLocalSurferProfile } from '../../map/views/Board3D/localSurferProfiles'

jest.mock('../../map/views/Board3D/Board3D', () => function MockBoard({ studioTime, studioProfile, onUnavailable }) {
    return <><output data-testid="cinematic">{JSON.stringify({ studioTime, studioProfile })}</output>
        <button onClick={() => onUnavailable('WebGL unavailable')}>Simulate renderer error</button></>
})
const cue = { key: 'victory:2', kind: 'victory', playerId: 2, reason: 'beach', durationMs: 8400 }
const scene = () => JSON.parse(screen.getByTestId('cinematic').textContent)
beforeEach(() => { localStorage.clear(); jest.useFakeTimers() })
afterEach(() => jest.useRealTimers())

test('2D shows the same winner without WebGL; 3D resumes from the session timestamp and saved appearance', () => {
    saveLocalSurferProfile('2', { character: 'female', boardType: 'longboard' })
    const startedAt = Date.now() - 2500
    const onSkip = jest.fn(), onViewModeChange = jest.fn()
    const props = { cue, startedAt, onSkip, onViewModeChange }
    const { rerender } = render(<MatchVictory {...props} viewMode="2d"/>)
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
    expect(screen.getByText('Player 3 wins!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to 3D view' }))
    expect(onViewModeChange).toHaveBeenCalledWith('3d')
    rerender(<MatchVictory {...props} viewMode="3d"/>)
    expect(scene().studioTime).toBe(2500)
    expect(scene().studioProfile).toEqual({ playerId: '2', character: 'female', boardType: 'longboard' })
    act(() => jest.advanceTimersByTime(1000))
    rerender(<MatchVictory {...props} viewMode="2d"/>)
    rerender(<MatchVictory {...props} viewMode="3d"/>)
    expect(scene().studioTime).toBe(3500)
    fireEvent.click(screen.getByRole('button', { name: 'Skip celebration' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
})

test('Dominion and reduced motion never mount the beach cinematic', () => {
    const props = { cue: { ...cue, reason: 'dominion' }, startedAt: Date.now(), viewMode: '3d', onSkip: jest.fn() }
    const { rerender } = render(<MatchVictory {...props}/>)
    expect(screen.getByText('LAST SURFER STANDING')).toBeInTheDocument()
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
    rerender(<MatchVictory {...props} cue={cue} reduced/>)
    expect(screen.getByText('BEACH CHAMPION')).toBeInTheDocument()
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
})

test('WebGL failure falls back to a static winner without changing the selected view', () => {
    const onViewModeChange = jest.fn()
    render(<MatchVictory cue={cue} startedAt={Date.now()} viewMode="3d" onViewModeChange={onViewModeChange} onSkip={jest.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Simulate renderer error' }))
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
    expect(screen.getByText('Player 3 wins!')).toBeInTheDocument()
    expect(onViewModeChange).not.toHaveBeenCalled()
})

test('local celebration can be skipped and retains the final frame with result actions', () => {
    const onPlayAgain = jest.fn(), onLeave = jest.fn(), onSkip = jest.fn()
    const props = { cue, startedAt: Date.now(), viewMode: '3d', onPlayAgain, onLeave, onSkip }
    const { rerender } = render(<MatchVictory {...props}/>)
    expect(screen.queryByRole('button', { name: 'Launch fireworks' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Skip celebration' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Play again' })).not.toBeInTheDocument()
    rerender(<MatchVictory {...props} settled startedAt={null}/>)
    act(() => jest.advanceTimersByTime(60000))
    expect(scene().studioTime).toBe(8400)
    expect(screen.queryByRole('button', { name: 'Skip celebration' })).not.toBeInTheDocument()
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Launch fireworks' }))
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(2)
    expect(screen.getByText('Player 3 wins!')).toBeInTheDocument()
    expect(screen.queryByText('BEACH CHAMPION')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
    fireEvent.click(screen.getByRole('button', { name: 'Leave room' }))
    expect(onPlayAgain).toHaveBeenCalledTimes(1)
    expect(onLeave).toHaveBeenCalledTimes(1)
})

test('local static result offers both actions without replay or WebGL', () => {
    const props = { cue, settled: true, viewMode: '2d', onPlayAgain: jest.fn(), onLeave: jest.fn() }
    const { rerender } = render(<MatchVictory {...props}/>)
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()
    rerender(<MatchVictory {...props} viewMode="3d" forceStatic/>)
    expect(screen.queryByTestId('cinematic')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Leave room' })).toBeInTheDocument()
})

test('natural cinematic completion also offers the persistent result and fireworks', () => {
    const props = { cue, startedAt: Date.now(), viewMode: '3d', onPlayAgain: jest.fn(), onLeave: jest.fn(), onSkip: jest.fn() }
    const { rerender } = render(<MatchVictory {...props}/>)
    act(() => jest.advanceTimersByTime(8500))
    rerender(<MatchVictory {...props} settled startedAt={null}/>)
    expect(scene().studioTime).toBe(8400)
    expect(screen.getByRole('button', { name: 'Launch fireworks' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()
})

test('shared persistent result supports board inspection without a rematch or leave callback', () => {
    const onBackToBoard = jest.fn()
    const claimFireworks = jest.fn().mockReturnValueOnce(true).mockReturnValue(false)
    const props = { cue, settled: true, viewMode: '2d', onBackToBoard, claimFireworks }
    const first = render(<MatchVictory {...props}/>)
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
    expect(onBackToBoard).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Leave room' })).not.toBeInTheDocument()
    first.unmount()
    render(<MatchVictory {...props}/>)
    expect(screen.queryByTestId('victory-firework-burst')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Launch fireworks' }))
    expect(screen.getAllByTestId('victory-firework-burst')).toHaveLength(1)
})

test('current result uses shared actions and respects server-supplied disabled or absent callbacks', () => {
    const onPlayAgain = jest.fn(), onLeave = jest.fn(), onBackToBoard = jest.fn()
    const { rerender } = render(<SurfboardHudContext.Provider value={true}>
        <MatchVictory cue={cue} settled viewMode="2d" onBackToBoard={onBackToBoard}
            onPlayAgain={onPlayAgain} playAgainLabelKey="joinRematch" playAgainDisabled
            onLeave={onLeave} leaveDisabled/>
    </SurfboardHudContext.Provider>)
    const rematch = screen.getByRole('button', { name: 'Join rematch' })
    expect(rematch).toHaveClass('sk-next-action', 'sk-next-action--primary')
    expect(rematch).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Leave room' })).toBeDisabled()
    fireEvent.click(rematch)
    expect(onPlayAgain).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
    expect(onBackToBoard).toHaveBeenCalledTimes(1)
    rerender(<SurfboardHudContext.Provider value={true}>
        <MatchVictory cue={cue} settled viewMode="2d" onBackToBoard={onBackToBoard}/>
        <ResultReopen onClick={onBackToBoard}/>
    </SurfboardHudContext.Provider>)
    expect(screen.queryByRole('button', { name: 'Join rematch' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave room' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View result' })).toHaveClass('sk-next-action')
})

test('translated result changes its labels without remounting the celebration', async () => {
    await intl.init({ currentLocale: 'en', locales: { en, fr } })
    const claimFireworks = jest.fn().mockReturnValue(true)
    const result = <SurfboardHudContext.Provider value={true}><MatchVictory cue={cue} settled viewMode="2d"
        onBackToBoard={jest.fn()} onPlayAgain={jest.fn()} onLeave={jest.fn()} claimFireworks={claimFireworks}/></SurfboardHudContext.Provider>
    const { rerender } = render(result)
    expect(screen.getByText('Player 3 wins!')).toBeInTheDocument()
    await intl.init({ currentLocale: 'fr', locales: { en, fr } })
    rerender(React.cloneElement(result, {}, React.cloneElement(result.props.children)))
    expect(screen.getByText('Joueur 3 gagne !')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rejouer' })).toBeInTheDocument()
    expect(claimFireworks).toHaveBeenCalledTimes(1)
    await intl.init({ currentLocale: 'en', locales: { en, fr } })
})
