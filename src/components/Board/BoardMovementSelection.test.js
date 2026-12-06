import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import Board from './Board'
import { SurfboardHudContext } from './PlayerControlDock'
import { setupR1, setupAdaptiveR1, r1MoveTargets, r1DropTargets } from '../../game/r1/SurfKingR1'

jest.mock('../../map/views/Board3D/Board3D', () => ({snapshot, onCellSelect}) => <div data-testid="map-targets">
    {snapshot.targetHighlight.cellIds.map(id => <button key={id} onClick={() => onCellSelect(id)}>{snapshot.targetHighlight.kind === 'attack' ? 'Attack target ' : 'Destination '}{id}</button>)}
    {snapshot.targetHighlight.attackCellIds?.map(id => <span key={id}>Attack target {id}</span>)}
</div>)
jest.mock('../HexGrid', () => ({ HexGrid: ({cellProps, onHexClick, activeCellIds}) => <div data-testid="map-targets">
    {(activeCellIds || jest.requireActual('../../map/layout/boardLayout').BOARD_LAYOUT.map(cell => cell.id)).flatMap(id => {
        const { highlight, attackHighlight } = cellProps(id)
        return [highlight && <button key={'primary'+id} onClick={() => onHexClick({position:id})}>{highlight.kind === 'attack' ? 'Attack target ' : 'Destination '}{id}</button>, attackHighlight && <span key={'attack'+id}>Attack target {id}</span>]
    })}
</div> }))
jest.mock('./R1Controls', () => ({selection, setSelection}) => <>
    <button aria-pressed={selection?.kind === 'move'} onClick={() => setSelection(selection?.kind === 'move' ? null : {kind:'move'})}>Move</button>
    <button aria-pressed={selection?.kind === 'drop'} onClick={() => setSelection(selection?.kind === 'drop' ? null : {kind:'drop',diceCount:1})}>Attack</button>
</>)

test.each([['Fixed','2d',setupR1],['Fixed','3d',setupR1],['Dynamic','2d',setupAdaptiveR1],['Dynamic','3d',setupAdaptiveR1]])('%s %s uses the selected legal destination, never Move itself, to dispatch', (_, viewMode, setup) => {
    const ctx = {numPlayers:2,currentPlayer:'0',random:{Number:()=>0,Shuffle:xs=>xs.slice()}}
    const G = setup(ctx)
    const moves = {quickManeuver:jest.fn(), maneuver:jest.fn()}
    const ids = r1MoveTargets({...G,currentMove:'maneuver'},ctx)
    expect(ids.length).toBeGreaterThan(0)
    render(<SurfboardHudContext.Provider value={true}><Board G={G} ctx={ctx} moves={moves} viewMode={viewMode}/></SurfboardHudContext.Provider>)
    expect(screen.getAllByRole('button',{name:/^Destination /})).toHaveLength(ids.length)
    fireEvent.click(screen.getByRole('button',{name:'Destination '+ids[0]}))
    expect(moves.quickManeuver).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Move'}))
    expect(screen.getAllByRole('button',{name:/^Destination /})).toHaveLength(ids.length)
    expect(moves.quickManeuver).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Move'}))
    expect(screen.getAllByRole('button',{name:/^Destination /})).toHaveLength(ids.length)
    fireEvent.click(screen.getByRole('button',{name:'Move'}))
    fireEvent.click(screen.getByRole('button',{name:'Destination '+ids[0]}))
    expect(moves.quickManeuver).toHaveBeenCalledTimes(1)
    expect(moves.quickManeuver).toHaveBeenCalledWith(ids[0])
    expect(moves.maneuver).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button',{name:/^Destination /})).toHaveLength(ids.length)
})

test.each(['2d','3d'])('mandatory Surf Current %s targets do not need a Move selection', viewMode => {
    const ctx = {numPlayers:2,currentPlayer:'0',random:{Number:()=>0,Shuffle:xs=>xs.slice()}}
    const G = setupR1(ctx)
    G.currentMove = 'current_first'
    const ids = r1MoveTargets(G,ctx)
    const moves = {quickManeuver:jest.fn(),maneuver:jest.fn()}
    render(<SurfboardHudContext.Provider value={true}><Board G={G} ctx={ctx} moves={moves} viewMode={viewMode}/></SurfboardHudContext.Provider>)
    expect(screen.getAllByRole('button',{name:/^Destination /})).toHaveLength(ids.length)
    fireEvent.click(screen.getByRole('button',{name:'Destination '+ids[0]}))
    expect(moves.maneuver).toHaveBeenCalledTimes(1)
    expect(moves.maneuver).toHaveBeenCalledWith(ids[0])
    expect(moves.quickManeuver).not.toHaveBeenCalled()
})

 test.each([['Fixed','2d',setupR1],['Fixed','3d',setupR1],['Dynamic','2d',setupAdaptiveR1],['Dynamic','3d',setupAdaptiveR1]])('%s %s toggles all, attack-only and movement-only without dispatch', (_, viewMode, setup) => {
    const ctx = {numPlayers:2,currentPlayer:'0',random:{Number:()=>0,Shuffle:xs=>xs.slice()}}
    const G = setup(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = 3
    G.players[1].cellPosition = r1MoveTargets({...G,currentMove:'maneuver'},ctx)[0]
    const attackIds = r1DropTargets(G,ctx)
    const moveIds = r1MoveTargets({...G,currentMove:'maneuver'},ctx)
    expect(attackIds.length).toBeGreaterThan(0)
    expect(moveIds.length).toBeGreaterThan(0)
    const moves = {quickManeuver:jest.fn(),maneuver:jest.fn(),dropIn:jest.fn()}
    render(<SurfboardHudContext.Provider value={true}><Board G={G} ctx={ctx} moves={moves} viewMode={viewMode}/></SurfboardHudContext.Provider>)
    const counts = () => [screen.queryAllByText(/^Destination /).length, screen.queryAllByText(/^Attack target /).length]
    const move = () => fireEvent.click(screen.getByRole('button',{name:'Move'}))
    const attack = () => fireEvent.click(screen.getByRole('button',{name:'Attack'}))
    expect(counts()).toEqual([moveIds.length,attackIds.length])
    attack()
    expect(counts()).toEqual([0,attackIds.length])
    move()
    expect(counts()).toEqual([moveIds.length,0])
    move()
    expect(counts()).toEqual([moveIds.length,attackIds.length])
    move()
    attack()
    expect(counts()).toEqual([0,attackIds.length])
    attack()
    expect(counts()).toEqual([moveIds.length,attackIds.length])
    Object.values(moves).forEach(fn => expect(fn).not.toHaveBeenCalled())
})
