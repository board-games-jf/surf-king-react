import React from 'react'
import { fireEvent, render } from '@testing-library/react'
import HexGrid from './HexGrid'
import { BOARD_LAYOUT } from '../../map/layout/boardLayout'

test('draws all 53 cells at the shared board coordinates and forwards the original cell ID', () => {
    const onHexClick = jest.fn()
    const { container } = render(
        <HexGrid cellProps={() => ({})} renderCell={() => null} onHexClick={onHexClick} />
    )

    const cells = container.querySelectorAll('svg > g')
    expect(cells).toHaveLength(53)
    BOARD_LAYOUT.forEach(({ id, x, z }) => {
        expect(cells[id].getAttribute('transform')).toBe(`translate(${x} ${z})`)
    })
    fireEvent.click(cells[7].querySelector('polygon'))
    expect(onHexClick).toHaveBeenCalledWith({ position: 7 })
})

test('draws noninteractive inset highlights without changing original cell click IDs', () => {
    const onHexClick = jest.fn()
    const props = { renderCell: () => null, onHexClick }
    const { container, rerender } = render(<HexGrid {...props} cellProps={id => ({
        highlight: [7, 14].includes(id) ? { kind: 'move', color: '#9bf4d4', preview: true } : null,
    })} />)
    const overlays = container.querySelectorAll('[data-target-highlight="move"]')
    expect(overlays).toHaveLength(2)
    expect(overlays[0]).toHaveAttribute('pointer-events', 'none')
    expect(overlays[0]).toHaveAttribute('data-target-preview', 'true')
    fireEvent.click(overlays[0].parentElement.querySelector('polygon'))
    expect(onHexClick).toHaveBeenCalledWith({ position: 7 })
    rerender(<HexGrid {...props} cellProps={id => ({
        highlight: id === 14 ? { kind: 'attack', color: '#ff9882', preview: false } : null,
    })} />)
    expect(container.querySelectorAll('[data-target-highlight="move"]')).toHaveLength(0)
    expect(container.querySelectorAll('[data-target-highlight="attack"]')).toHaveLength(1)
})

test('renders highlighted hexes behind the surfer', () => {
    const { container } = render(<HexGrid onHexClick={jest.fn()}
        cellProps={id => id === 7 ? { highlight: { kind: 'move', color: '#9bf4d4' }, attackHighlight: { color: '#ff9882' } } : {}}
        renderCell={id => id === 7 ? <circle data-surfer="true" r="10"/> : null} />)
    const highlights = container.querySelectorAll('[data-target-highlight]')
    const surfer = container.querySelector('[data-surfer="true"]')
    expect(highlights).toHaveLength(2)
    highlights.forEach(layer => {
        expect(layer).toHaveAttribute('pointer-events', 'none')
        expect(layer.compareDocumentPosition(surfer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
})

test('hover and leave forward exact IDs independently of clicks', () => {
    const onHexHover = jest.fn()
    const onHexClick = jest.fn()
    const { container } = render(<HexGrid cellProps={() => ({})} renderCell={() => null}
        onHexClick={onHexClick} onHexHover={onHexHover} inspectedCellId={7} />)
    const hex = container.querySelector('[data-cell-id="7"]')
    expect(hex).toHaveAttribute('data-inspected', 'true')
    fireEvent.mouseEnter(hex)
    expect(onHexHover).toHaveBeenLastCalledWith(7)
    expect(onHexClick).not.toHaveBeenCalled()
    fireEvent.mouseLeave(hex)
    expect(onHexHover).toHaveBeenLastCalledWith(null)
    fireEvent.click(hex)
    expect(onHexClick).toHaveBeenCalledWith({ position: 7 })
})

test('blocked hex icons are noninteractive and separate from valid highlights', () => {
    const onHexClick = jest.fn()
    const { container } = render(<HexGrid renderCell={() => null} onHexClick={onHexClick}
        cellProps={id => ({ blocked: id === 1 ? { code: 'minimum', symbol: 'one', color: '#ffcc82', label: '1 energy · Drop In only' } : null })}/>)
    const blocked = container.querySelector('[data-target-blocked="minimum"]')
    expect(blocked).toHaveAttribute('pointer-events', 'none')
    expect(blocked.parentElement.querySelector('svg[aria-label="1 energy · Drop In only"]')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-target-highlight]')).toHaveLength(0)
    fireEvent.click(container.querySelector('[data-cell-id="1"]'))
    expect(onHexClick).toHaveBeenCalledWith({ position: 1 })
})

test('individual opponent labels replace duplicate ambiguous cell glyphs', () => {
    const { container } = render(<HexGrid renderCell={() => null} onHexClick={jest.fn()}
        cellProps={id => ({ blocked: id === 1 ? { playerId: 0, code: 'minimum', symbol: 'one', color: '#ffcc82', label: '1 energy · Drop In only' } : null })}/>)
    const blocked = container.querySelector('[data-target-blocked="minimum"]')
    expect(blocked).toBeInTheDocument()
    expect(blocked.parentElement.querySelector('svg[aria-label="1 energy · Drop In only"]')).not.toBeInTheDocument()
})

test('mixed actions use two unfilled segments on a single perimeter', () => {
    const { container } = render(<HexGrid onHexClick={jest.fn()} renderCell={() => null}
        cellProps={id => id === 7 ? { highlight: { kind: 'move', color: '#9bf4d4' }, attackHighlight: { color: '#ff9882' } } : {}} />)
    const mixed = container.querySelector('[data-mixed-target-border]')
    const move = mixed.querySelector('[data-target-highlight="move"]')
    const attack = mixed.querySelector('[data-target-highlight="attack"]')
    expect(move.tagName.toLowerCase()).toBe('polyline')
    expect(attack.tagName.toLowerCase()).toBe('polyline')
    expect(move).toHaveAttribute('fill', 'none')
    expect(attack).toHaveAttribute('fill', 'none')
    expect(move.getAttribute('points').split(' ').at(-1)).toBe(attack.getAttribute('points').split(' ')[0])
    expect(attack.getAttribute('points').split(' ').at(-1)).toBe(move.getAttribute('points').split(' ')[0])
    expect(mixed).toHaveAttribute('pointer-events', 'none')
})

test('hover and selection are separate from mixed semantic paths and do not intercept clicks', () => {
    const props = { onHexClick: jest.fn(), onHexHover: jest.fn(), renderCell: () => null,
        cellProps: id => id === 7 ? { highlight: { kind: 'move', color: '#9bf4d4' }, attackHighlight: { color: '#ff9882' } } : {} }
    const { container, rerender } = render(<HexGrid {...props} hoveredCellId={7} selectedCellId={7}/>)
    const cell = container.querySelector('[data-cell-id="7"]').parentElement
    expect(cell).toHaveAttribute('data-hex-hover', 'true')
    expect(cell.querySelector('[data-hex-selection]')).toHaveAttribute('pointer-events', 'none')
    expect(cell.querySelector('.hex-hover-glow')).toHaveAttribute('pointer-events', 'none')
    expect(cell.querySelectorAll('[data-target-highlight]')).toHaveLength(2)
    rerender(<HexGrid {...props} hoveredCellId={8} selectedCellId={7}/>)
    expect(cell).not.toHaveAttribute('data-hex-hover')
    expect(cell.querySelector('[data-hex-selection]')).toBeInTheDocument()
    rerender(<HexGrid {...props} hoveredCellId={null} selectedCellId={null}/>)
    expect(cell.querySelector('[data-hex-selection]')).not.toBeInTheDocument()
    expect(cell.querySelectorAll('[data-target-highlight]')).toHaveLength(2)
    expect(props.onHexClick).not.toHaveBeenCalled()
})

test('hazard, capacity and selection coexist with legal action highlights', () => {
    const { container } = render(<HexGrid onHexClick={jest.fn()} renderCell={() => null} selectedCellId={7}
        cellProps={id => id === 7 ? { highlight: { kind: 'move', color: '#9bf4d4' }, status: { count: 1, capacity: 2, danger: true, activeDanger: true, terrain: 'Shark' } }
            : id === 8 ? { status: { count: 2, capacity: 2, full: true, blocked: true } } : {}}/>)
    const cell = container.querySelector('[data-cell-id="7"]').parentElement
    expect(cell.querySelector('[data-hex-danger]')).toHaveAttribute('pointer-events', 'none')
    expect(cell.querySelector('.hex-danger-ripple')).toBeInTheDocument()
    expect(cell.querySelector('[data-hazard-medallion="Shark"]')).toBeInTheDocument()
    expect(cell.querySelector('[data-hex-occupancy]')).not.toBeInTheDocument()
    expect(cell.querySelector('[data-target-highlight="move"]')).toBeInTheDocument()
    expect(cell.querySelector('[data-hex-selection]')).toBeInTheDocument()
    expect(cell.querySelector('[data-hex-blocked]')).not.toBeInTheDocument()
    const full = container.querySelector('[data-cell-id="8"]').parentElement
    expect(full.querySelector('[data-hex-occupancy]')).not.toBeInTheDocument()
    expect(full.querySelector('[data-hex-blocked]')).toBeInTheDocument()
})


test.each([2, 4, 6])('active course filters hidden cells at cut %i without renumbering', cut => {
    const ids = BOARD_LAYOUT.filter(c => Math.abs(c.x) <= cut).map(c => c.id)
    const click = jest.fn()
    const { container } = render(<HexGrid activeCellIds={ids} onHexClick={click} renderCell={() => null} cellProps={() => ({})} />)
    expect(Array.from(container.querySelectorAll('[data-cell-id]'), cell => Number(cell.dataset.cellId))).toEqual(ids)
    fireEvent.click(container.querySelector('[data-cell-id="50"]'))
    expect(click).toHaveBeenCalledWith({ position: 50 })
})


test.each([2, 4, 6])('continuous visual numbering keeps original click IDs for cut %i', cut => {
    const ids = BOARD_LAYOUT.filter(c => Math.abs(c.x) <= cut).map(c => c.id)
    const click = jest.fn()
    const { container } = render(<HexGrid activeCellIds={ids} cellProps={() => ({})} renderCell={() => null} onHexClick={click} />)
    expect(Array.from(container.querySelectorAll('[data-hex-number]'), node => Number(node.textContent))).toEqual(ids.map((_, i) => i + 1))
    fireEvent.click(container.querySelector('[data-cell-id="' + ids.at(-1) + '"]'))
    expect(click).toHaveBeenCalledWith({ position: ids.at(-1) })
})

test.each([[2, 22], [4, 34], [6, 50]])('narrow course hides removed row and renders finish gate posts (%i)', (cut, count) => {
    const ids = BOARD_LAYOUT.filter(c => Math.abs(c.x) <= cut && c.row !== 13).map(c => c.id)
    const click = jest.fn()
    const props = { onHexClick: click, renderCell: () => null, cellProps: () => ({}) }
    const { container, rerender } = render(<HexGrid {...props} activeCellIds={ids}/>)
    expect(container.querySelectorAll('[data-cell-id]')).toHaveLength(count)
    expect(container.querySelectorAll('[data-finish-gate]')).toHaveLength(cut === 6 ? 4 : 2)
    expect(container.querySelectorAll('[data-finish-water="foam"]')).toHaveLength(cut === 6 ? 8 : 4)
    expect(container.querySelectorAll('[data-finish-water="splash"]')).toHaveLength(cut === 6 ? 8 : 4)
    for (const id of [46, 47, 48]) expect(container.querySelector('[data-cell-id="' + id + '"]')).toBeNull()
    expect(Array.from(container.querySelectorAll('[data-hex-number]'), node => Number(node.textContent))).toEqual(ids.map((_, i) => i + 1))
    expect(container.querySelector('[data-finish-gate]')).toHaveAttribute('pointer-events', 'none')
    fireEvent.click(container.querySelector('[data-cell-id="50"]'))
    expect(click).toHaveBeenCalledWith({ position: 50 })
    rerender(<HexGrid {...props} activeCellIds={BOARD_LAYOUT.filter(c => Math.abs(c.x) <= cut).map(c => c.id)}/>)
    expect(container.querySelectorAll('[data-finish-gate]')).toHaveLength(0)
    rerender(<HexGrid {...props}/>)
    expect(container.querySelectorAll('[data-cell-id]')).toHaveLength(53)
    expect(container.querySelectorAll('[data-finish-gate]')).toHaveLength(0)
})

 test('persistent SVG target halves keep identity and outgoing color when filters change', () => {
    const props = {onHexClick:jest.fn(),renderCell:()=>null}
    const move = {kind:'move',color:'#9bf4d4'}
    const attack = {color:'#ff9882'}
    const {container,rerender} = render(<HexGrid {...props} cellProps={id=>id===7 ? {highlight:move,attackHighlight:attack}: {}}/>)
    const cell = container.querySelector('[data-cell-id="7"]').parentElement
    const active = kind => Array.from(cell.querySelectorAll('.hex-target-half[data-active="true"]')).filter(g=>g.firstChild.getAttribute('stroke')===kind)
    const shared = active(move.color)[0], outgoing = active(attack.color)[0]
    expect(shared).toBeDefined()
    expect(outgoing).toBeDefined()
    rerender(<HexGrid {...props} cellProps={id=>id===7 ? {highlight:move}: {}}/>)
    expect(active(move.color)).toContain(shared)
    expect(outgoing).toHaveAttribute('data-active','false')
    expect(outgoing.firstChild).toHaveAttribute('stroke',attack.color)
    rerender(<HexGrid {...props} cellProps={()=>({})}/>)
    expect(shared).toHaveAttribute('data-active','false')
    expect(cell.querySelector('[data-target-highlight]')).toBeNull()
})

test('one neutral relief persists across filters without changing picking', () => {
    const props = {onHexClick:jest.fn(),renderCell:()=>null}
    const move = {kind:'move',color:'#9bf4d4'}
    const attack = {color:'#ff9882'}
    const {container,rerender} = render(<HexGrid {...props} cellProps={id=>id===7 ? {highlight:move,attackHighlight:attack}: {}}/>)
    const cell = container.querySelector('[data-cell-id="7"]').parentElement
    const relief = cell.querySelector('.hex-target-relief')
    expect(relief).toHaveAttribute('data-active','true')
    expect(relief).toHaveAttribute('pointer-events','none')
    rerender(<HexGrid {...props} cellProps={id=>id===7 ? {attackHighlight:attack,status:{count:1}}: {}}/>)
    expect(cell.querySelector('.hex-target-relief')).toBe(relief)
    expect(relief).toHaveAttribute('data-active','true')
    expect(relief).toHaveAttribute('data-occupied','true')
    rerender(<HexGrid {...props} cellProps={()=>({})}/>)
    expect(relief).toHaveAttribute('data-active','false')
    fireEvent.click(cell.querySelector('[data-cell-id="7"]'))
    expect(props.onHexClick).toHaveBeenCalledWith({position:7})
})
