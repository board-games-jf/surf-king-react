import React from 'react'
import { render, screen, within, fireEvent, act } from '@testing-library/react'
import R1Controls from './R1Controls'
import { SurfboardHudContext } from './PlayerControlDock'
import { getR1HexFeedback } from './r1HexFeedback'
import { getR1CardFeedback } from './r1CardFeedback'
import { createR1Deck, setupR1, setupAdaptiveR1, useR1Card, recoverR1, r1MoveTargets } from '../../game/r1/SurfKingR1'

test('shows distinct illustrations and current R1 effects, including Surf Current', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const unique = createR1Deck().filter((card, index, cards) => cards.findIndex((c) => c.Name === card.Name) === index)
    G.players[0].cards = unique
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    const hand = screen.getByLabelText('Player 1 hand')
    const buttons = within(hand).getAllByRole('button')
    expect(buttons).toHaveLength(14)
    const sources = buttons.map((button) => button.querySelector('img').getAttribute('src'))
    expect(new Set(sources).size).toBe(14)
    expect(sources.every((src) => src.endsWith('.webp'))).toBe(true)
    expect(buttons.every((button) => button.hasAttribute('data-card-tone'))).toBe(true)
    const stone = within(hand).getByRole('button', { name: /Stone/ })
    expect(stone).toHaveAttribute('data-card-tone', 'obstacle')
    expect(stone.querySelector('.r1-card-effect')).toBeNull()
    expect(stone.querySelector('.r1-card-ready')).toBeNull()
    expect(stone).toHaveTextContent('the surfer who first enters normally loses 1 energy and Stone is removed')
    expect(within(hand).getByRole('button', { name: /Hang loose/i })).toHaveAttribute('data-card-tone', 'protection')
    expect(within(hand).getByRole('button', { name: /^Change\b/ })).toHaveAttribute('data-card-tone', 'jump')
    expect(within(hand).getByRole('button', { name: /Surf Current/ })).toHaveTextContent('Move two legal steps')
    expect(within(hand).getByRole('button', { name: /Island/ })).toHaveTextContent(
        'every ordinary entry restores 2 energy, up to 5; Island stays in place'
    )
    expect(screen.getByLabelText('Round play order').querySelector('[aria-current="step"]')).toHaveAccessibleName(
        /Player 1/
    )
})

test('keyboard attack shortcut selects a legal opponent and explains blocked states', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const setSelection = jest.fn()
    const onTarget = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection, onTarget }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: /Attack · Drop In/ })).not.toBeInTheDocument()
    expect(screen.getByText('Attacks unlock in round 2.', { selector: '[id^="r1-drop-status-"]' })).toBeInTheDocument()
    G.turn = 2
    delete G.cells[1].player
    G.players[1].cellPosition = 14
    G.cells[14].player = { position: 1 }
    rerender(<R1Controls {...props} />)
    const attack = screen.getByRole('button', { name: 'Attack Player 2' })
    fireEvent.click(attack)
    expect(setSelection).toHaveBeenCalledWith({
        kind: 'drop',
        diceCount: 1,
        targetCell: 14,
        targetPlayerId: 1,
        returnTo: { kind: 'board' },
    })
    rerender(<R1Controls {...props} selection={{ kind: 'drop', diceCount: 1 }} />)
    expect(screen.getByRole('button', { name: /Focus camera on Player 2/ })).toHaveAttribute(
        'data-attack-target',
        'true'
    )
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close attack selection' }))
    expect(setSelection).toHaveBeenLastCalledWith(null)
    fireEvent.click(screen.getByRole('button', { name: 'Attack Player 2' }))
    expect(onTarget).toHaveBeenCalledWith(14, 1)
    G.currentMove = 'maneuver'
    rerender(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: 'Attack Player 2' })).toBeEnabled()
    expect(screen.getByTitle('Card unavailable')).toBeInTheDocument()
    expect(screen.getByText('Select a hex')).toBeInTheDocument()
    G.players[0].energy = 1
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Attack Player 2' })).not.toBeInTheDocument()
    expect(screen.getByText('Drop In requires at least 2 energy.', { selector: '[id^="r1-drop-status-"]' })).toBeInTheDocument()
    G.players[0].energy = 2
    G.currentMove = 'current_second'
    G.moved = true
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Attack Player 2' })).not.toBeInTheDocument()
    expect(screen.getByText('Complete Surf Current movement first.', { selector: '[id^="r1-drop-status-"]' })).toBeInTheDocument()
})

test('Drop In shortcut starts target selection without rolling and explains unavailability', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx),
        setSelection = jest.fn(),
        onTarget = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection, onTarget }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: 'Drop In' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Drop In' })).toHaveAccessibleDescription(/round 2/i)
    expect(screen.getByText('Attacks unlock in round 2.', { selector: '.r1-drop-unavailable' })).toBeInTheDocument()
    G.turn = 2
    G.players[1].cellPosition = 14
    rerender(<R1Controls {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Drop In' }))
    expect(setSelection).toHaveBeenCalledWith({ kind: 'drop', diceCount: 1 })
    expect(onTarget).not.toHaveBeenCalled()
    rerender(<R1Controls {...props} selection={{ kind: 'drop', diceCount: 1 }} />)
    expect(screen.getByText('Choose an opponent')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Attack dice' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Attack Player 2' })).toHaveAccessibleDescription(
        /Hex 15.*2 of 5 energy.*1 die/i
    )
    expect(
        screen
            .getByRole('button', { name: 'Attack Player 2' })
            .querySelectorAll('.r1-drop-target-energy [data-filled="true"]')
    ).toHaveLength(2)
})

test('dice chooser limits risk to energy minus one and shows each pair result', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    delete G.cells[1].player
    G.players[1].cellPosition = 14
    G.cells[14].player = { position: 1 }
    const setSelection = jest.fn()
    const props = {
        G,
        ctx,
        moves: {},
        setSelection,
        onTarget: jest.fn(),
        selection: { kind: 'drop', diceCount: 1, targetCell: 14, targetPlayerId: 1 },
    }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: '1 die' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '2 dice' })).not.toBeInTheDocument()
    G.players[0].energy = 3
    rerender(<R1Controls {...props} />)
    fireEvent.click(screen.getByRole('button', { name: '2 dice' }))
    expect(setSelection).toHaveBeenCalledWith({ ...props.selection, diceCount: 2 })
    G.atkDices = [6, 2]
    G.defDices = [5, 4]
    G.dropResult = { attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 1 }
    rerender(<R1Controls {...props} />)
    expect(screen.getByText('1 opponent(s) in range · Free attack, maximum energy loss 2 energy')).toBeInTheDocument()
    expect(screen.getByLabelText('Attacker, Player 1, 1 energy lost')).toHaveTextContent('3/5 energy')
    expect(screen.getByLabelText('Defender, Player 2, 1 energy lost')).toHaveTextContent('2/5 energy')
    expect(
        screen.getByLabelText('Attacker, Player 1, 1 energy lost').querySelector('[data-loss="true"]')
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Attacker 6, defender 5, Defender −1')).toBeInTheDocument()
    expect(
        screen
            .getByLabelText('Attacker, Player 1, 1 energy lost')
            .querySelector('.r1-result-die-row')
            .querySelectorAll('.r1-die-pip[data-visible="true"]')
    ).toHaveLength(6)
    expect(
        screen
            .getByLabelText('Defender, Player 2, 1 energy lost')
            .querySelector('.r1-result-die-row')
            .querySelectorAll('.r1-die-pip[data-visible="true"]')
    ).toHaveLength(5)
    expect(screen.getByLabelText('Attacker 2, defender 4, Attacker −1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    rerender(<R1Controls {...props} />)
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    G.dropResult = { ...G.dropResult, id: 1, attackerLoss: 0 }
    rerender(<R1Controls {...props} />)
    expect(screen.getByLabelText('Attacker, Player 1, 0 energy lost').querySelector('.r1-dice-energy')).toBeNull()
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
})

test('dice result offers a repeat only while the same opponent remains eligible', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].cellPosition = 14
    G.atkDices = [3]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 0 }
    const setSelection = jest.fn()
    const onRepeatDrop = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection, onRepeatDrop, onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    G.players[0].energy = 1
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Attack again' })).not.toBeInTheDocument()
    G.players[0].energy = 3
    rerender(<R1Controls {...props} />)
    expect(screen.getByText('Stand-off!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /1 die/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Attack again' }))
    expect(onRepeatDrop).toHaveBeenCalledWith(14, 1, 1)
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
})

test('a map-selected opponent remains selected when choosing dice', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].cellPosition = 4
    const setSelection = jest.fn()
    const onTarget = jest.fn()
    const selection = { kind: 'drop', diceCount: 1, targetCell: 4, targetPlayerId: 1 }
    render(
        <R1Controls G={G} ctx={ctx} moves={{}} selection={selection} setSelection={setSelection} onTarget={onTarget} />
    )
    fireEvent.click(screen.getByRole('button', { name: '2 dice' }))
    expect(setSelection).toHaveBeenCalledWith({ ...selection, diceCount: 2 })
    fireEvent.click(screen.getByRole('button', { name: 'Choose opponent' }))
    expect(setSelection).toHaveBeenCalledWith({ kind: 'drop', diceCount: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Drop In · Player 2' }))
    expect(onTarget).toHaveBeenCalledWith(4, 1)
})

test('attack back returns to its originating hex or dice result', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].cellPosition = 14
    G.atkDices = [3]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 0 }
    const setSelection = jest.fn(),
        onBackAttack = jest.fn()
    const base = { G, ctx, moves: {}, setSelection, onBackAttack, onTarget: jest.fn() }
    const returnTo = { kind: 'hex', boardAction: { id: 14, placement: { left: 20, top: 20 } } }
    const selected = { kind: 'drop', diceCount: 1, targetCell: 14, targetPlayerId: 1 }
    const { rerender } = render(<R1Controls {...base} selection={{ ...selected, returnTo }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back to hex' }))
    expect(onBackAttack).toHaveBeenCalledWith(returnTo)
    rerender(<R1Controls {...base} selection={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Attack again' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    rerender(<R1Controls {...base} selection={{ ...selected, returnTo: { kind: 'dice' } }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back to dice result' }))
    expect(setSelection).toHaveBeenLastCalledWith(null)
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
})

test('floating HUD selects and confirms immediate cards, while disabled cards remain inspectable', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = createR1Deck().filter((c, i, a) => a.findIndex((x) => x.Name === c.Name) === i)
    const moves = { useCard: jest.fn(), pass: jest.fn(), quickManeuver: jest.fn() }
    const setSelection = jest.fn()
    const props = { G, ctx, moves, selection: null, setSelection, onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByLabelText('R1 match controls')).toHaveClass('r1-floating-hud')
    expect(screen.getByRole('button', { name: /Focus camera on Player 1, 2 of 5 energy/ })).toBeInTheDocument()
    const hand = screen.getByLabelText('Player 1 hand')
    const energyCard = within(hand).getByRole('button', { name: /Energy x2/ })
    fireEvent.click(energyCard)
    const index = G.players[0].cards.findIndex((c) => c.Name === 'Energy x2')
    expect(setSelection).toHaveBeenCalledWith({ kind: 'card', index })
    expect(moves.useCard).not.toHaveBeenCalled()
    rerender(<R1Controls {...props} selection={{ kind: 'card', index }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Use card' }))
    expect(moves.useCard).toHaveBeenCalledWith(index)
    expect(setSelection).toHaveBeenLastCalledWith(null)
    rerender(<R1Controls {...props} />)
    const attackCard = within(hand).getByRole('button', { name: /Big wave/ })
    expect(attackCard).toHaveAttribute('aria-disabled', 'true')
    setSelection.mockClear()
    fireEvent.click(attackCard)
    expect(setSelection).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Use card' })).not.toBeInTheDocument()
    expect(
        screen.getByText(/Opponent within 2 hexes loses up to 2 energy/, {
            selector: '.r1-card-detail .r1-card-description',
        })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /Move to hex/ })[0])
    expect(moves.quickManeuver).toHaveBeenCalledTimes(1)
})

test('a fallen opponent exposes a mandatory swap or keep decision, not movement', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    const moves = { resolveSwap: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    const choice = screen.getByRole('group', { name: 'Position conquest' })
    expect(within(choice).getByText(/Player 2 fell\./)).toBeInTheDocument()
    expect(within(choice).getByText('Swap uses all movement. You can still attack and conquer again.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Move', exact: true })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Attack · Drop In/ })).not.toBeInTheDocument()
    fireEvent.click(within(choice).getByRole('button', { name: 'Swap positions' }))
    fireEvent.click(within(choice).getByRole('button', { name: 'Stay' }))
    expect(moves.resolveSwap.mock.calls).toEqual([[true], [false]])
    G.currentMove = 'swap_card'
    G.pendingSwap = null
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('group', { name: 'Position conquest' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'End turn' })).toBeEnabled()
    expect(screen.getByText('Movement used · Attack, play a non-movement card or end turn.')).toBeInTheDocument()
})

test('hover and keyboard focus instantly explain cards without selecting or playing them', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = createR1Deck().filter((c, i, a) => a.findIndex((x) => x.Name === c.Name) === i)
    const setSelection = jest.fn()
    const onPreviewCard = jest.fn()
    const moves = { useCard: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection, onPreviewCard, onTarget: jest.fn() }
    render(<R1Controls {...props} />)
    const hand = screen.getByLabelText('Player 1 hand')
    const energy = within(hand).getByRole('button', { name: /Energy x2/ })
    fireEvent.mouseEnter(energy)
    expect(screen.getByRole('img', { name: 'Available' })).toBeInTheDocument()
    expect(screen.getByText('Your energy: 2 → 4 energy')).toBeInTheDocument()
    expect(screen.getByText('Select this card to continue.')).toBeInTheDocument()
    expect(onPreviewCard).toHaveBeenLastCalledWith(G.players[0].cards.find((c) => c.Name === 'Energy x2').id)
    expect(setSelection).not.toHaveBeenCalled()
    expect(moves.useCard).not.toHaveBeenCalled()
    fireEvent.mouseLeave(energy)
    expect(onPreviewCard).toHaveBeenLastCalledWith(null)
    const attack = within(hand).getByRole('button', { name: /Big wave/ })
    fireEvent.focus(attack)
    expect(screen.getByRole('img', { name: 'Unavailable' })).toBeInTheDocument()
    expect(screen.getByText('Attacks unlock in round 2.', { selector: '.r1-blocked-reason' })).toBeInTheDocument()
    fireEvent.blur(attack)
    expect(onPreviewCard).toHaveBeenLastCalledWith(null)
})

test('compact hex panel exists only during inspection and pinned selection can be dismissed', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const onClearHex = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), onClearHex }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.queryByLabelText('Hex information')).not.toBeInTheDocument()
    const info = {
        id: 28,
        title: 'Shark',
        entry: 'Ordinary entry costs 2 energy.',
        status: 'ready',
        action: 'Click to move here.',
        risk: 'Entering will cause a fall.',
        occupant: null,
    }
    rerender(<R1Controls {...props} hexFeedback={info} />)
    const panel = screen.getByLabelText('Hex information')
    expect(within(panel).getByText('Shark')).toBeInTheDocument()
    expect(within(panel).getByText('−2 energy')).toBeInTheDocument()
    expect(within(panel).getByText('Fall risk')).toBeInTheDocument()
    expect(within(panel).getByText('Move here')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close hex information' })).not.toBeInTheDocument()
    rerender(<R1Controls {...props} hexFeedback={info} pinnedHex />)
    fireEvent.click(screen.getByRole('button', { name: 'Close hex information' }))
    expect(onClearHex).toHaveBeenCalledTimes(1)
    rerender(<R1Controls {...props} />)
    expect(screen.queryByLabelText('Hex information')).not.toBeInTheDocument()
    expect(screen.queryByText('Round 1: no attacks.')).not.toBeInTheDocument()
})

test('unavailable attack inspection shows a general reason and stays pinned without selecting', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].cards = createR1Deck().filter((c, i, a) => a.findIndex((x) => x.Name === c.Name) === i)
    G.players[1].energy = 1
    delete G.cells[G.players[2].cellPosition].player
    G.players[2].cellPosition = 7
    G.cells[7].player = { position: 2 }
    G.players[2].activeCard = [{ Name: 'Amulet' }]
    const setSelection = jest.fn()
    const onPreviewCard = jest.fn()
    const moves = { useCard: jest.fn() }
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={moves}
            selection={null}
            setSelection={setSelection}
            onPreviewCard={onPreviewCard}
            onTarget={jest.fn()}
        />
    )
    const attack = within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Big wave/ })
    fireEvent.mouseEnter(attack)
    expect(screen.queryByLabelText('Blocked opponents')).not.toBeInTheDocument()
    expect(document.querySelector('.r1-blocked-reason')).toBeInTheDocument()
    fireEvent.click(attack)
    fireEvent.mouseLeave(attack)
    expect(screen.getByRole('button', { name: 'Close card information' })).toBeInTheDocument()
    expect(setSelection).not.toHaveBeenCalled()
    expect(moves.useCard).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close card information' }))
    expect(onPreviewCard).toHaveBeenLastCalledWith(null)
})

test('two opponents sharing a hex can be selected independently; protection is individual', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].cellPosition = 7
    G.players[2].cellPosition = 7
    const onTarget = jest.fn()
    const props = { G, ctx, moves: {}, selection: { kind: 'drop', diceCount: 1 }, setSelection: jest.fn(), onTarget }
    const { rerender } = render(<R1Controls {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Attack Player 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Attack Player 3' }))
    expect(onTarget).toHaveBeenNthCalledWith(1, 7, 1)
    expect(onTarget).toHaveBeenNthCalledWith(2, 7, 2)
    G.players[2].activeCard = [{ Name: 'Hang loose' }]
    rerender(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: 'Attack Player 2' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Attack Player 3' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Focus camera on Player 3.*Drop In shield/ })).toBeInTheDocument()
})

test('shared hex panel shows terrain and both independent surfer details together', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].cards = createR1Deck()
        .filter((c) => c.Name === 'Big wave')
        .slice(0, 1)
    G.players[1].cellPosition = G.players[2].cellPosition = 7
    G.players[1].energy = 1
    G.players[2].energy = 4
    G.players[2].activeCard = [{ Name: 'Amulet' }]
    G.cells[7].obstacle = { Name: 'Island' }
    const selection = { kind: 'card', index: 0 }
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={selection}
            setSelection={jest.fn()}
            onTarget={jest.fn()}
            hexFeedback={getR1HexFeedback(G, ctx, 7, selection)}
            pinnedHex
        />
    )
    const panel = within(screen.getByLabelText('Hex information'))
    expect(panel.getByText('Island')).toBeInTheDocument()
    expect(panel.getByText('+2 energy')).toBeInTheDocument()
    expect(panel.getByLabelText('2 of 2 spaces occupied')).toHaveTextContent('Full')
    const p2 = within(panel.getByRole('group', { name: 'Player 2 details' }))
    const p3 = within(panel.getByRole('group', { name: 'Player 3 details' }))
    expect(p2.getByRole('meter')).toHaveAttribute('aria-valuenow', '1')
    expect(p3.getByRole('meter')).toHaveAttribute('aria-valuenow', '4')
    expect(p2.getByText('1 energy · Drop In only')).toBeInTheDocument()
    expect(p3.getByText('Amulet · Protected')).toBeInTheDocument()
    expect(p3.getByText('Amulet')).toBeInTheDocument()
})

test('shows the draw and discard piles and allows inspecting discarded cards', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.discardedCards = [createR1Deck().find(card => card.Name === 'Big wave'), createR1Deck().find(card => card.Name === 'Stone')]
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    expect(screen.getByLabelText(`Draw pile: ${G.deck.length} cards`)).toBeInTheDocument()
    const discard = screen.getByRole('button', { name: /Discard 2/ })
    fireEvent.click(discard)
    const discarded = screen.getByLabelText('Discarded cards')
    expect(discarded).toHaveTextContent(G.discardedCards[0].Name)
    expect(discarded.querySelectorAll('.r1-card-view.r1-discard-card')).toHaveLength(2)
    expect(discarded.querySelectorAll('.r1-card-view > .r1-card-art')).toHaveLength(2)
    const stone = within(discarded).getByRole('button', { name: 'Inspect discarded Stone' })
    expect(within(discarded).getAllByRole('button', { name: /^Inspect discarded/ })[0]).toBe(stone)
    fireEvent.click(stone)
    expect(stone).toHaveAttribute('aria-pressed', 'true')
    expect(within(discarded).getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('Place within 3 hexes')
    expect(within(discarded).getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('Read only')
    fireEvent.click(within(discarded).getByRole('button', { name: 'Inspect discarded Big wave' }))
    expect(stone).toHaveAttribute('aria-pressed', 'false')
    expect(within(discarded).getByRole('status', { name: 'Discarded card detail' })).toHaveTextContent('loses up to 2 energy')
    expect(screen.getByLabelText('Player 1 hand').querySelector('.r1-card-view > .r1-card-art')).toBeInTheDocument()
    expect(screen.getByLabelText('Discarded cards')).toHaveTextContent('shuffled on the next draw')
    fireEvent.click(discard)
    expect(screen.queryByLabelText('Discarded cards')).not.toBeInTheDocument()
    fireEvent.click(discard)
    expect(screen.queryByLabelText('Discarded card detail')).not.toBeInTheDocument()
})

test('shows the actual terrain energy loss when a new event arrives', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    G.terrainEnergyEvent = { id: 1, playerId: 0, source: 'Shark', amount: 1 }
    rerender(<R1Controls {...props} terrainNotice={G.terrainEnergyEvent} />)
    expect(screen.getByRole('status', { name: 'Terrain energy loss' })).toHaveTextContent(
        'Player 1 · Shark · −1 energy'
    )
})

test('animates the discard returning to the deck when a draw reshuffles it', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.discardedCards = G.deck.splice(0)
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByLabelText('Card piles')).toHaveAttribute('data-reshuffling', 'false')
    G.deck = G.discardedCards.splice(0)
    rerender(<R1Controls {...props} />)
    expect(screen.getByLabelText('Card piles')).toHaveAttribute('data-reshuffling', 'true')
    act(() => {
        jest.runOnlyPendingTimers()
    })
    expect(screen.getByLabelText('Card piles')).toHaveAttribute('data-reshuffling', 'false')
    jest.useRealTimers()
})

test('Stone inspection explains the effect, available locations and next step', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = [createR1Deck().find((card) => card.Name === 'Stone')]
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    const stone = within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Stone/ })
    fireEvent.mouseEnter(stone)
    expect(
        screen.getByText(/Place within 3 hexes; the surfer who first enters normally loses 1 energy/, {
            selector: '.r1-card-description',
        })
    ).toBeInTheDocument()
    expect(screen.queryByText(/\d+ available hexes/)).not.toBeInTheDocument()
    expect(screen.getByText('Select this card to continue.')).toBeInTheDocument()
    fireEvent.click(stone)
    expect(props.setSelection).toHaveBeenLastCalledWith({ kind: 'card', index: 0 })
    rerender(<R1Controls {...props} selection={{ kind: 'card', index: 0 }} />)
    expect(screen.getByText('Choose a highlighted hex.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    const panel = screen.getByLabelText('Card information')
    expect(within(panel).getByText('Place: 3 hexes')).toBeInTheDocument()
    const picker = within(panel).getByLabelText('Choose target hex by number').closest('details')
    expect(picker).not.toHaveAttribute('open')
    expect(panel).toContainElement(screen.getByLabelText('Legal target hexes'))
    expect(document.querySelector('.r1-hud-context .r1-targets')).toBeNull()
    picker.open = true
    const target = within(picker).getAllByRole('button', { name: /Select hex / })[0]
    const hex = Number(target.getAttribute('aria-label').replace('Select hex ', '')) - 1
    fireEvent.click(target)
    expect(props.onTarget).toHaveBeenCalledWith(hex)
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    expect(screen.getByLabelText('Card information')).toBeInTheDocument()
})

test('player indicators focus their own surfer without selecting a game action', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const focus = jest.fn(),
        selection = jest.fn(),
        target = jest.fn()
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={null}
            setSelection={selection}
            onTarget={target}
            onFocusPlayer={focus}
        />
    )
    const player = screen.getByRole('button', { name: /Focus camera on Player 2/ })
    expect(player.querySelectorAll('.r1-player-energy-segments [data-filled="true"]')).toHaveLength(G.players[1].energy)
    expect(player.querySelectorAll('.r1-player-energy-segments [data-filled]')).toHaveLength(5)
    fireEvent.click(player)
    fireEvent.click(player)
    expect(focus).toHaveBeenCalledTimes(2)
    expect(focus).toHaveBeenCalledWith(1)
    expect(selection).not.toHaveBeenCalled()
    expect(target).not.toHaveBeenCalled()
})

test('Island feedback shows the real gain and explains a full energy meter', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    G.terrainEnergyEvent = { id: 1, playerId: 0, source: 'Island', amount: 1, direction: 'gain' }
    rerender(<R1Controls {...props} terrainNotice={G.terrainEnergyEvent} />)
    expect(screen.getByRole('status', { name: 'Terrain energy gain' })).toHaveTextContent('Island · +1 energy')
    G.terrainEnergyEvent = { id: 2, playerId: 0, source: 'Island', amount: 0, direction: 'gain' }
    rerender(<R1Controls {...props} terrainNotice={G.terrainEnergyEvent} />)
    expect(screen.getByRole('status', { name: 'Terrain energy gain' })).toHaveTextContent('Energy full (5/5)')
})

test('selected card can be deselected from its details', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].cards = [createR1Deck().find((card) => card.Name === 'Energy x2')]
    const setSelection = jest.fn()
    const moves = { pass: jest.fn() }
    const props = { G, ctx, moves, selection: { kind: 'card', index: 0 }, setSelection, onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Move' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Attack · Drop In/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Deselect card' }))
    expect(setSelection).toHaveBeenCalledWith(null)
    expect(moves.pass).not.toHaveBeenCalled()
    rerender(<R1Controls {...props} selection={null} />)
    expect(screen.getAllByRole('button', { name: /Move to hex/ }).length).toBeGreaterThan(0)
})

test('inspecting another card temporarily hides the selected card targets', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].cellPosition = 7
    G.players[2].cellPosition = 7
    const deck = createR1Deck()
    G.players[0].cards = [deck.find((card) => card.Name === 'Big wave'), deck.find((card) => card.Name === 'Amulet')]
    const setSelection = jest.fn()
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={{ kind: 'card', index: 0 }}
            setSelection={setSelection}
            onTarget={jest.fn()}
        />
    )
    expect(screen.getByRole('button', { name: 'Attack Player 2' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const amulet = within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Amulet/ })
    fireEvent.mouseEnter(amulet)
    expect(screen.getByText('Select this card to switch.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Attack Player 2' })).not.toBeInTheDocument()
    expect(setSelection).not.toHaveBeenCalled()
    fireEvent.mouseLeave(amulet)
    expect(screen.getByRole('button', { name: 'Attack Player 2' })).toBeInTheDocument()
})

test('players who have played show a check in the round order', () => {
    const ctx = { numPlayers: 2, currentPlayer: '1', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.order = [0, 1]
    G.completedInRound = 1
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    const played = screen.getByRole('button', { name: /Focus camera on Player 1.*played/ })
    expect(played.querySelector('.r1-player-played')).toBeInTheDocument()
    expect(
        screen
            .getByRole('button', { name: /Focus camera on Player 2.*current turn/ })
            .querySelector('.r1-player-played')
    ).toBeNull()
})

test('single occupant does not repeat the same blocked reason as a hex action', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const hexFeedback = {
        id: 7,
        title: 'Water',
        entry: '',
        action: 'Only Drop In can finish this opponent.',
        status: 'blocked',
        occupants: [{ position: 1, energy: 1, blocked: '1 energy · Drop In only' }],
    }
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={null}
            setSelection={() => {}}
            onTarget={() => {}}
            hexFeedback={hexFeedback}
        />
    )
    const panel = screen.getByLabelText('Hex information')
    expect(within(panel).queryByText('1 energy · Drop In only')).not.toBeInTheDocument()
    expect(panel.querySelector('.r1-hex-action')).toHaveTextContent('Drop In only')
})

test('single eligible occupant uses the hex action instead of repeating target status', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const hexFeedback = {
        id: 7,
        title: 'Water',
        entry: '',
        action: 'Click to use this attack.',
        status: 'ready',
        occupants: [{ position: 1, energy: 2, eligible: true }],
    }
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={null}
            setSelection={() => {}}
            onTarget={() => {}}
            hexFeedback={hexFeedback}
        />
    )
    const panel = screen.getByLabelText('Hex information')
    expect(within(panel).queryByText('Eligible target')).not.toBeInTheDocument()
    expect(panel.querySelector('.r1-hex-action')).toHaveTextContent('Attack here')
})

test('single protected opponent shows Amulet only once in the hex action', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const hexFeedback = {
        id: 7,
        title: 'Water',
        entry: '',
        action: 'This opponent is protected.',
        status: 'blocked',
        occupants: [{ position: 1, energy: 2, states: ['Amulet · Protected'], blocked: 'Amulet' }],
    }
    render(
        <R1Controls
            G={G}
            ctx={ctx}
            moves={{}}
            selection={null}
            setSelection={() => {}}
            onTarget={() => {}}
            hexFeedback={hexFeedback}
        />
    )
    const panel = screen.getByLabelText('Hex information')
    expect(within(panel).getAllByText('Amulet · Protected')).toHaveLength(1)
    expect(panel.querySelector('.r1-hex-action')).toHaveTextContent('Amulet · Protected')
    expect(within(panel).queryByText('Amulet', { exact: true })).not.toBeInTheDocument()
})

test('round header uses actual shuffled order and only completed turns have checks', () => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.order = [2, 0, 1]
    G.completedInRound = 1
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    const header = screen.getByLabelText('Round status')
    expect(header).not.toHaveTextContent('SURF KING')
    expect(header).toHaveTextContent('2/3')
    expect(within(header).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    const players = within(screen.getByLabelText('Round play order')).getAllByRole('button')
    expect(players.map((p) => p.querySelector('.r1-sidebar-turn-label').textContent)).toEqual([
        'Turn completed',
        'Playing now',
        'Up next',
    ])
    expect(players[0].querySelector('.r1-player-played')).toBeInTheDocument()
    expect(players[1].querySelector('.r1-player-played')).toBeNull()
    expect(players[2].querySelector('.r1-player-played')).toBeNull()
})
test('sidebar shows fixed shuffled ordinals and live hand counts without card identities', () => {
    const ctx = { numPlayers: 4, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.order = [2, 0, 3, 1]
    G.completedInRound = 1
    G.players[2].cards = []
    G.players[3].cards = createR1Deck().slice(0, 4)
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    const sidebar = screen.getByLabelText('Round play order')
    const players = () => within(sidebar).getAllByRole('button')
    const read = selector => players().map(p => p.querySelector(selector).textContent)
    expect(read('.r1-sidebar-player-copy > strong')).toEqual(['Player 3', 'Player 1', 'Player 4', 'Player 2'])
    expect(read('.r1-sidebar-turn-position')).toEqual(['1st', '2nd', '3rd', '4th'])
    expect(read('.r1-sidebar-hand-count')).toEqual(['0', '2', '4', '2'])
    expect(read('.r1-sidebar-turn-label')).toEqual(['Turn completed', 'Playing now', 'Up next', 'Waiting'])
    expect(players()[2]).toHaveAccessibleName(/4 cards, Up next, 3rd in turn order/i)
    expect(sidebar).not.toHaveTextContent(G.players[3].cards[0].Name)
    G.players[0].cards = []
    G.players[2].cards = createR1Deck().slice(0, 1)
    G.completedInRound = 0
    G.turn += 1
    rerender(<R1Controls {...props} ctx={{ ...ctx, currentPlayer: '2' }} />)
    expect(read('.r1-sidebar-turn-position')).toEqual(['1st', '2nd', '3rd', '4th'])
    expect(read('.r1-sidebar-hand-count')).toEqual(['1', '0', '4', '2'])
    expect(read('.r1-sidebar-turn-label')).toEqual(['Playing now', 'Up next', 'Waiting', 'Waiting'])
})
test('card rail distinguishes availability from confirmed use; repeat Drop In is not completion', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].cellPosition = 14
    G.players[0].cards = [createR1Deck().find((card) => card.Name === 'Energy x2')]
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByTitle('Card available')).toHaveAttribute('data-state', 'available')
    expect(screen.getByTitle('Card available').querySelector('.r1-card-used-check')).toBeNull()
    expect(screen.getByText('Select a hex')).toBeInTheDocument()
    expect(within(screen.getByLabelText('Turn progress')).getByRole('button', { name: 'Drop In' })).toBeEnabled()
    G.currentMove = 'maneuver'
    rerender(<R1Controls {...props} />)
    expect(screen.getByTitle('Card unavailable')).toHaveAttribute('data-state', 'unavailable')
    expect(screen.getByTitle('Card unavailable').querySelector('.r1-card-used-check')).toBeNull()
    G.cardVisualEvent = { playerId: 0, round: 2, turnSlot: 0, name: 'Energy x2' }
    rerender(<R1Controls {...props} />)
    expect(screen.getByTitle('Card used')).toHaveAttribute('data-state', 'used')
    const hand = within(screen.getByTitle('Card used')).getByRole('button')
    expect(hand).toBeEnabled()
    expect(hand).toHaveAccessibleDescription(/card used/i)
    expect(hand.querySelector('.r1-card-used-check')).toBeInTheDocument()
    G.dropResult = { attackerId: 0, defenderId: 1 }
    rerender(<R1Controls {...props} />)
    const progress = screen.getByLabelText('Turn progress')
    expect(within(progress).queryByText('Drop In used')).not.toBeInTheDocument()
    expect(within(progress).getByRole('button', { name: 'Drop In' })).toBeEnabled()
    expect(progress.querySelector('.r1-turn-guidance')).toHaveTextContent('Select a hex')
    expect(progress.querySelector('.r1-turn-history')).toBeNull()
    rerender(<R1Controls {...props} selection={{ kind: 'drop', diceCount: 1 }} />)
    expect(within(progress).getByText('Choose an opponent')).toBeInTheDocument()
    G.turn = 3
    rerender(<R1Controls {...props} />)
    expect(screen.getByTitle('Card unavailable')).toHaveAttribute('data-state', 'unavailable')
    expect(screen.getByTitle('Card unavailable').querySelector('.r1-card-used-check')).toBeNull()
})

test('dice chooser shows target-specific qualitative advantage for each legal choice', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].cellPosition = 14
    G.players[1].energy = 2
    const props = {
        G,
        ctx,
        moves: {},
        selection: { kind: 'drop', diceCount: 1, targetCell: 14, targetPlayerId: 1 },
        setSelection: jest.fn(),
        onTarget: jest.fn(),
    }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: '1 die' })).toHaveAttribute('data-advantage', 'unfavorable')
    const amber = screen.getByRole('button', { name: '2 dice' })
    expect(amber).toHaveAttribute('data-advantage', 'balanced')
    expect(within(amber).getByRole('img', { name: /Balanced: chance to knock down/ })).toHaveAttribute('data-advantage', 'balanced')
    G.players[0].energy = 4
    rerender(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: '1 die' })).toHaveAttribute('data-advantage', 'balanced')
    expect(screen.getByRole('button', { name: '2 dice' })).toHaveAttribute('data-advantage', 'balanced')
    G.players[0].energy = 3
    G.players[1].energy = 1
    rerender(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: '2 dice' })).toHaveAttribute('data-advantage', 'favorable')
    expect(screen.getByRole('button', { name: '2 dice' })).toHaveTextContent('Up to −1')
    expect(screen.getByRole('button', { name: '2 dice' })).toHaveAccessibleDescription(/Maximum own energy loss: 1/)
    expect(screen.getByRole('button', { name: '2 dice' }).querySelectorAll('.r1-dice-option-face')).toHaveLength(2)
    expect(screen.getByRole('button', { name: '2 dice' }).querySelector('.r1-combat-caption')).toBeNull()
    G.players[1].energy = 5
    rerender(<R1Controls {...props} />)
    expect(screen.getByRole('button', { name: '2 dice' })).toHaveAttribute('data-advantage', 'unfavorable')
    expect(screen.getByRole('button', { name: '2 dice' })).not.toHaveTextContent('%')
    G.players[0].energy = 2
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: '2 dice' })).toBeNull()
})

test('temporary match messages disappear while dice results remain open', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.message = 'Recovered with Lifeguard Float.'
    const props = { G, ctx, moves: {}, selection: null, setSelection: () => {}, onTarget: () => {} }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.getByRole('group', { name: 'Player control dock' })).toContainElement(screen.getByText(G.message))
    act(() => jest.advanceTimersByTime(3500))
    expect(screen.queryByText(G.message)).not.toBeInTheDocument()
    G.message = 'Player 2 loses 1 energy.'
    G.atkDices = [4]
    G.defDices = [3]
    rerender(<R1Controls {...props} />)
    expect(screen.getByText(G.message)).toBeInTheDocument()
    act(() => jest.advanceTimersByTime(3500))
    expect(screen.queryByText(G.message)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    jest.useRealTimers()
})

test('fallen opponent decision follows dice result in the same panel', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    G.atkDices = [6]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const moves = { resolveSwap: jest.fn() }
    const { unmount } = render(
        <R1Controls G={G} ctx={ctx} moves={moves} selection={null} setSelection={() => {}} onTarget={() => {}} />
    )
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Position conquest' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    const defender = screen.getByLabelText('Defender, Player 2, 1 energy lost')
    expect(defender.querySelector('[data-loss="true"]')).toHaveTextContent('−1')
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    act(() => jest.advanceTimersByTime(900))
    expect(within(defender).getByText('Fell!')).toBeInTheDocument()
    expect(defender.querySelector('[data-loss="true"]')).toBeNull()
    const choice = screen.getByRole('group', { name: 'Position conquest' })
    expect(choice.closest('.r1-dice-event')).toContainElement(screen.getByLabelText('Drop In dice results'))
    fireEvent.click(within(choice).getByRole('button', { name: 'Stay' }))
    expect(moves.resolveSwap).toHaveBeenCalledWith(false)
    unmount()
    jest.useRealTimers()
})

test('consecutive dice results replace player energy rows instead of accumulating', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.atkDices = [4]
    G.defDices = [2]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    for (let id = 2; id <= 4; id++) {
        G.dropResult = { ...G.dropResult, id }
        rerender(<R1Controls {...props} />)
        expect(screen.getAllByLabelText(/Attacker, Player 1,/)).toHaveLength(1)
        expect(screen.getAllByLabelText(/Defender, Player 2,/)).toHaveLength(1)
        expect(screen.getAllByLabelText('Drop In dice results')).toHaveLength(1)
    }
})

test('identifies the fallen opponent card actually retained after a duel', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    const card = G.players[1].cards[0]
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender, unmount } = render(<R1Controls {...props} />)
    G.players[1].cards = G.players[1].cards.filter((item) => item.id !== card.id)
    G.players[0].cards = [...G.players[0].cards, card]
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    G.atkDices = [6]
    G.defDices = [1]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    rerender(<R1Controls {...props} />)
    expect(screen.queryByLabelText('Received card: ' + card.Name)).not.toBeInTheDocument()
    act(() => jest.advanceTimersByTime(900))
    expect(screen.getByLabelText('Received card: ' + card.Name)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    const hand = screen.getByLabelText('Player 1 hand')
    expect(hand.querySelector('[data-new-card="true"]')).toHaveTextContent(card.Name)
    expect(hand.querySelectorAll('[data-new-card="true"]')).toHaveLength(1)
    unmount()
    jest.useRealTimers()
})

test('marks an ordinary newly drawn card until the player selects it', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    const card = createR1Deck().find(item => !G.players[0].cards.some(existing => existing.id === item.id))
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props}/>)
    expect(screen.getByLabelText('Player 1 hand').querySelector('[data-new-card="true"]')).toBeNull()
    G.players[0].cards = [...G.players[0].cards, card]
    rerender(<R1Controls {...props}/>)
    const marked = screen.getByLabelText('Player 1 hand').querySelector('[data-new-card="true"]')
    expect(marked).toHaveTextContent('New')
    fireEvent.click(marked)
    expect(marked).not.toHaveAttribute('data-new-card')
})

test('does not announce a transferred card that was discarded immediately', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    const card = G.players[1].cards[0]
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender, unmount } = render(<R1Controls {...props} />)
    G.players[1].cards = G.players[1].cards.filter((item) => item.id !== card.id)
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    G.atkDices = [6]
    G.defDices = [1]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    rerender(<R1Controls {...props} />)
    act(() => jest.advanceTimersByTime(900))
    expect(screen.queryByLabelText('Received card: ' + card.Name)).not.toBeInTheDocument()
    unmount()
    jest.useRealTimers()
})


test.each([
    [0, 1, 0, [6], [3], 'Knockdown!'],
    [0, 1, 1, [6], [3], 'Defender hit!'],
    [1, 0, 2, [2], [4], 'Attacker hit!'],
    [1, 1, 1, [6, 2], [5, 4], 'Trading blows!'],
    [0, 0, 2, [4], [4], 'Stand-off!'], // Legacy snapshot
    [1, 0, 2, [4], [4], 'Attacker hit!'],
])('dice result reports actual losses (%i, %i) with an outcome-first title', (attackerLoss, defenderLoss, energy, attack, defense, title) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = energy
    G.players[1].cellPosition = energy === 0 ? G.players[0].cellPosition : 14
    G.atkDices = attack
    G.defDices = defense
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss, defenderLoss }
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    const panel = screen.getByLabelText('Drop In dice results').closest('.r1-dice-event')
    expect(within(panel).getByText(title)).toBeInTheDocument()
    expect(panel.querySelector('[data-role="attacker"] .r1-dice-role')).toHaveTextContent(/^Attacker$/)
    expect(panel.querySelector('[data-role="defender"] .r1-dice-role')).toHaveTextContent(/^Defender$/)
    expect(within(panel).queryByText('Drop In result')).not.toBeInTheDocument()
    if (energy === 0) {
        expect(within(panel).getByText('Fell!')).toBeInTheDocument()
        expect(within(panel).queryByRole('group', { name: 'Position conquest' })).not.toBeInTheDocument()
    }
})

test('repeat dice use the accessible compact advantage scale and Stop only dismisses the result', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = 1
    G.players[1].cellPosition = 14
    G.atkDices = [2, 1]
    G.defDices = [4]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 0 }
    const onRepeatDrop = jest.fn(), setSelection = jest.fn()
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={setSelection} onRepeatDrop={onRepeatDrop} onTarget={() => {}} />)
    const group = screen.getByRole('group', { name: 'Attack dice' })
    const option = within(group).getByRole('button', { name: /2 dice/ })
    expect(option.querySelector('.r1-combat-marker')).toBeInTheDocument()
    expect(option.querySelector('.r1-combat-caption')).toBeNull()
    expect(within(option).getByRole('img', { name: /Favorable: chance to knock down/ })).toBeInTheDocument()
    const amber = within(group).getByRole('button', { name: '1 die' })
    expect(amber).toHaveAttribute('data-advantage', 'balanced')
    expect(within(amber).getByRole('img', { name: /Balanced: chance to knock down/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(onRepeatDrop).not.toHaveBeenCalled()
    expect(setSelection).not.toHaveBeenCalled()
})


test('last result can be reopened without rolling or replaying a resolved decision', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = 1
    G.players[1].cellPosition = 14
    G.atkDices = [6, 4]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const onRepeatDrop = jest.fn(), setSelection = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection, onRepeatDrop, onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    const reopen = screen.getByRole('button', { name: 'Reopen dice result' })
    G.players[0].energy = 4
    rerender(<R1Controls {...props} />)
    fireEvent.click(reopen)
    expect(screen.getByLabelText('Attacker, Player 1, 0 energy lost')).toHaveTextContent('3/5 energy')
    expect(screen.getByRole('img', { name: 'Attacker 6, defender 3, Defender −1' })).toBeInTheDocument()
    expect(screen.getByText('No energy lost')).toBeInTheDocument()
    expect(screen.getByLabelText('Attacker, Player 1, 0 energy lost').querySelectorAll('.r1-die')).toHaveLength(2)
    expect(onRepeatDrop).not.toHaveBeenCalled()
    expect(setSelection).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    rerender(<R1Controls {...props} rollingDrop />)
    expect(screen.queryByRole('button', { name: 'Reopen dice result' })).not.toBeInTheDocument()
    G.atkDices = []
    G.defDices = []
    G.dropResult = null
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Reopen dice result' })).not.toBeInTheDocument()
})

test('ties omit the consequence row and repeat choices retain the original blank dice and maximum loss', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = 1
    G.players[1].cellPosition = 14
    G.atkDices = [6, 4]
    G.defDices = [6]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 0 }
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    const result = screen.getByLabelText('Drop In dice results')
    expect(result.querySelector('.r1-result-consequence')).toBeNull()
    expect(result.querySelector('[data-role="attacker"] .r1-result-die-row[data-result="unpaired"] .r1-die')).toBeInTheDocument()
    const group = screen.getByRole('group', { name: 'Attack dice' })
    const option = within(group).getByRole('button', { name: '2 dice' })
    expect(option.querySelectorAll('.r1-dice-option-face')).toHaveLength(2)
    expect(option).toHaveAccessibleDescription(/Maximum own energy loss: 1/)
    expect(option).toHaveTextContent('Up to −1')
    expect(option.querySelector('.r1-combat-caption')).toBeNull()
})


test('closing a pending knockdown keeps one compact decision with cards and result access', () => {
    jest.useFakeTimers()
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 3
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    G.atkDices = [6]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const moves = { resolveSwap: jest.fn() }, setSelection = jest.fn(), onRepeatDrop = jest.fn()
    const props = { G, ctx, moves, selection: null, setSelection, onRepeatDrop, onTarget: jest.fn() }
    const { rerender, unmount } = render(<R1Controls {...props} />)
    expect(screen.queryByRole('button', { name: 'Back from dice result' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show cards' })).toHaveTextContent('Cards')
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    const compact = screen.getByRole('group', { name: 'Position conquest' })
    expect(compact).toHaveAttribute('data-compact', 'true')
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(dock).toContainElement(compact)
    expect(compact.parentElement.querySelector('.r1-action-bar')).toBeNull()
    expect(dock.querySelectorAll('.r1-glass')).toHaveLength(0)
    expect(dock.querySelector('.sk-personal-cards')).toBeNull()
    expect(within(compact).getByText('Knockdown!')).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: 'Position conquest' })).toHaveLength(1)
    expect(within(compact).getByRole('button', { name: 'Show cards' })).toHaveTextContent('Cards')
    fireEvent.click(within(compact).getByRole('button', { name: 'Show cards' }))
    expect(within(compact).getByRole('button', { name: 'Hide cards' })).toHaveTextContent('Cards')
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(within(compact).getByRole('button', { name: 'Hide cards' }))
    fireEvent.click(within(compact).getByRole('button', { name: 'Reopen dice result' }))
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    const expanded = screen.getByRole('group', { name: 'Position conquest' })
    expect(expanded).toHaveAttribute('data-compact', 'false')
    expect(expanded.closest('.r1-dice-event')).toContainElement(screen.getByLabelText('Drop In dice results'))
    expect(screen.getByRole('group', { name: 'Player control dock' })).toBe(dock)
    expect(dock).toContainElement(expanded)
    expect(dock.querySelectorAll('.r1-glass')).toHaveLength(0)
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    expect(moves.resolveSwap).not.toHaveBeenCalled()
    expect(onRepeatDrop).not.toHaveBeenCalled()
    expect(setSelection).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Position conquest' })).getByRole('button', { name: 'Stay' }))
    expect(moves.resolveSwap).toHaveBeenCalledTimes(1)
    expect(moves.resolveSwap).toHaveBeenCalledWith(false)
    G.currentMove = 'use_card'
    G.pendingSwap = null
    rerender(<R1Controls {...props} />)
    expect(screen.queryByRole('group', { name: 'Position conquest' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reopen dice result' }))
    expect(screen.queryByRole('group', { name: 'Position conquest' })).not.toBeInTheDocument()
    unmount()
    jest.useRealTimers()
})


test.each([null, 2])('quick Lifeguard recovery consumes exactly one eligible card (selected index %s)', (selectedIndex) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    const deck = createR1Deck()
    const floats = deck.filter((card) => card.Name === 'Lifeguard float').slice(0, 2)
    G.players[0].cards = [deck.find((card) => card.Name === 'Storm'), ...floats]
    G.players[0].energy = 0
    G.currentMove = 'recover'
    const index = selectedIndex ?? 1
    const retained = G.players[0].cards[index === 1 ? 2 : 1].id
    const moves = { useCard: jest.fn((i) => useR1Card(G, ctx, i)), recover: jest.fn() }
    const setSelection = jest.fn()
    const props = { G, ctx, moves, selection: selectedIndex == null ? null : { kind: 'card', index: selectedIndex }, setSelection, onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    const options = screen.getByRole('group', { name: 'Recovery options' })
    expect(within(options).getByRole('button', { name: 'Recover free (1 energy)' })).toBeEnabled()
    fireEvent.click(within(options).getByRole('button', { name: 'Use Lifeguard float (3 energy)' }))
    expect(moves.useCard.mock.calls).toEqual([[index]])
    expect(moves.recover).not.toHaveBeenCalled()
    expect(setSelection).toHaveBeenLastCalledWith(null)
    expect(G.players[0].energy).toBe(3)
    expect(G.players[0].cards).toHaveLength(2)
    expect(G.players[0].cards.some((card) => card.id === retained)).toBe(true)
    expect(G.currentMove).toBe('maneuver')
    rerender(<R1Controls {...props} selection={null} />)
    expect(screen.queryByRole('group', { name: 'Recovery options' })).not.toBeInTheDocument()
})

test('recovery without Lifeguard float offers only the free action and preserves the hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = [createR1Deck().find((card) => card.Name === 'Storm')]
    G.players[0].energy = 0
    G.currentMove = 'recover'
    const moves = { useCard: jest.fn(), recover: jest.fn(() => recoverR1(G, ctx)) }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    render(<R1Controls {...props} />)
    const options = screen.getByRole('group', { name: 'Recovery options' })
    expect(within(options).queryByRole('button', { name: /Use Lifeguard float/ })).not.toBeInTheDocument()
    fireEvent.click(within(options).getByRole('button', { name: 'Recover free (1 energy)' }))
    expect(moves.recover).toHaveBeenCalledTimes(1)
    expect(moves.useCard).not.toHaveBeenCalled()
    expect(G.players[0].energy).toBe(1)
    expect(G.players[0].cards).toHaveLength(1)
    expect(G.currentMove).toBe('use_card')
})


test.each(['close', 'escape', 'external'])('temporary hand collapse ends when a targeted card is cancelled (%s)', (method) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = [createR1Deck().find((card) => card.Name === 'Cyclone')]
    const moves = { useCard: jest.fn(), pass: jest.fn() }
    const setSelection = jest.fn(), onTarget = jest.fn()
    const props = { G, ctx, moves, selection: null, setSelection, onTarget }
    const { rerender } = render(<R1Controls {...props} />)
    const card = within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Cyclone/ })
    fireEvent.click(card)
    const selection = { kind: 'card', index: 0 }
    expect(setSelection).toHaveBeenLastCalledWith(selection)
    rerender(<R1Controls {...props} selection={selection} />)
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    const close = screen.getByRole('button', { name: 'Deselect card' })
    if (method === 'close') fireEvent.click(close)
    if (method === 'escape') fireEvent.keyDown(close, { key: 'Escape' })
    if (method !== 'external') expect(setSelection).toHaveBeenLastCalledWith(null)
    rerender(<R1Controls {...props} />)
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Deselect card' })).not.toBeInTheDocument()
    expect(moves.useCard).not.toHaveBeenCalled()
    expect(moves.pass).not.toHaveBeenCalled()
    expect(onTarget).not.toHaveBeenCalled()
    expect(G.players[0].cards).toHaveLength(1)
    // A later selection still collapses the hand.
    fireEvent.click(within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Cyclone/ }))
    rerender(<R1Controls {...props} selection={selection} />)
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    rerender(<R1Controls {...props} />)
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
})


test('Jumping announces card consumption and turn end before selecting a legal landing', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: (xs) => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].cellPosition = 21
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Jumping')]
    const moves = { useCard: jest.fn() }
    const setSelection = jest.fn(), onTarget = jest.fn()
    const props = { G, ctx, moves, selection: null, setSelection, onTarget }
    const { rerender } = render(<R1Controls {...props} />)
    const card = within(screen.getByLabelText('Player 1 hand')).getByRole('button', { name: /Jumping/ })
    fireEvent.mouseEnter(card)
    expect(screen.getByText('Playing this card ends your turn.')).toBeInTheDocument()
    fireEvent.click(card)
    expect(setSelection).toHaveBeenLastCalledWith({ kind: 'card', index: 0 })
    expect(moves.useCard).not.toHaveBeenCalled()
    rerender(<R1Controls {...props} selection={{ kind: 'card', index: 0 }} />)
    const panel = screen.getByLabelText('Card information')
    expect(within(panel).getByText('Choose a highlighted hex to use this card and end your turn.')).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: 'Use card' })).not.toBeInTheDocument()
    const picker = within(panel).getByLabelText('Choose target hex by number').closest('details')
    picker.open = true
    fireEvent.click(within(picker).getByRole('button', { name: 'Select hex 29' }))
    expect(onTarget).toHaveBeenCalledWith(28)
    fireEvent.click(within(panel).getByRole('button', { name: 'Deselect card' }))
    expect(setSelection).toHaveBeenLastCalledWith(null)
    expect(moves.useCard).not.toHaveBeenCalled()
})


test('Surf Current shows mandatory step progress and no voluntary finish control', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[1].cellPosition = 4
    G.currentMove = 'current_first'
    G.message = 'Surf Current: choose your first mandatory step.'
    const moves = { pass: jest.fn(), quickManeuver: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props} />)
    expect(screen.queryByText(G.message)).not.toBeInTheDocument()
    expect(screen.getByText('Step 1/2 · Select a hex', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Drop In', exact: true })).toBeDisabled()
    expect(screen.getByText('Complete Surf Current movement first.', { selector: '[id^="r1-drop-status-"]' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'End turn' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Finish movement' })).not.toBeInTheDocument()
    G.players[0].cellPosition = 7
    G.currentMove = 'current_second'
    G.message = 'Surf Current: choose your mandatory second step.'
    G.moved = true
    rerender(<R1Controls {...props} />)
    expect(screen.queryByText(G.message)).not.toBeInTheDocument()
    expect(screen.getByText('Step 2/2 · Required', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Drop In', exact: true })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Finish movement' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'End turn' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Move to hex 15' }))
    expect(moves.quickManeuver).toHaveBeenCalledWith(14)
    expect(moves.pass).not.toHaveBeenCalled()
})

test.each(['swap_card', 'swap_attack'])('post-conquest HUD keeps attacks and End turn but no movement (%s)', phase => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.currentMove = phase
    G.moved = true
    G.players[0].cellPosition = 14
    G.players[0].energy = 3
    G.players[1].energy = 0
    G.players[2].cellPosition = 21
    const setSelection = jest.fn(), moves = { pass: jest.fn() }
    render(<R1Controls G={G} ctx={ctx} moves={moves} selection={null} setSelection={setSelection} onTarget={jest.fn()}/>)
    expect(screen.getByRole('button', { name: 'Drop In', exact: true })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'End turn' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Move', exact: true })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Drop In', exact: true }))
    expect(setSelection).toHaveBeenCalledWith({ kind: 'drop', diceCount: 2 })
})

test.each([undefined, 23])('movement card descriptions explain the spent movement rule (board %s)', boardSize => {
    const ctx = { numPlayers: 3, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.boardSize = boardSize
    G.turn = 2
    G.players[0].cards = ['Change', 'Jumping', 'Surf Current'].map(name => createR1Deck().find(card => card.Name === name))
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={jest.fn()} onTarget={jest.fn()}/>)
    const hand = screen.getByLabelText('Player 1 hand')
    for (const name of ['Change', 'Jumping', 'Surf Current']) {
        expect(within(hand).getByRole('button', { name: new RegExp('^' + name) })).toHaveTextContent('Uses all normal movement. Unavailable after a conquest swap.')
    }
    const change = within(hand).getByRole('button', { name: /^Change/ })
    expect(change).toHaveTextContent('Unlike a Drop In conquest, this card ends your turn.')
    fireEvent.mouseEnter(change)
    expect(screen.getByText(/Uses all normal movement/, { selector: '.r1-card-description' })).toBeVisible()
})

test('personal resources remain visible during bot turns without showing its hand', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[1].energy = 2
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Stone')]
    G.players[1].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    const setSelection = jest.fn(), moves = { useCard: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection, onTarget: jest.fn(), controllers: ['hard','human'], viewerPlayerId: 1 }
    const { rerender } = render(<R1Controls {...props} botTurn/>)
    const own = screen.getByRole('group', { name: 'Your resources: Player 2, 2 of 5 energy, 1 cards' })
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(dock).toContainElement(own)
    expect(dock.querySelector('.sk-personal-cards')).toBeNull()
    expect(own).toHaveTextContent('Waiting for your turn')
    const toggle = within(dock).getByRole('button', { name: 'Show cards' })
    expect(toggle).toHaveTextContent('1/5')
    fireEvent.click(toggle)
    const hand = screen.getByRole('group', { name: 'Player 2 hand' })
    expect(within(hand).getByText('Amulet')).toBeInTheDocument()
    expect(within(hand).queryByText('Stone')).not.toBeInTheDocument()
    fireEvent.click(within(hand).getByRole('button', { name: 'Inspect Amulet' }))
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Protect against opponent attacks and Change until your next turn.')
    expect(setSelection).not.toHaveBeenCalled()
    expect(moves.useCard).not.toHaveBeenCalled()
    fireEvent.click(within(dock).getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 2 hand')).not.toBeInTheDocument()
    rerender(<R1Controls {...props} ctx={{...ctx, currentPlayer: '1'}}/>)
    expect(within(screen.getByLabelText('Player 2 hand')).getByRole('button', { name: /Amulet/ })).toBeInTheDocument()
    expect(own).toHaveTextContent('Your turn')
    expect(own.querySelectorAll('[data-filled="true"]')).toHaveLength(2)
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
})


test('a resolved tied die marks the attacker as losing while unmatched dice remain neutral', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2
    G.players[0].energy = 2
    G.players[1].energy = 1
    G.players[1].cellPosition = 14
    G.atkDices = [6, 4]
    G.defDices = [6]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 0 }
    render(<R1Controls G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />)
    expect(screen.getByRole('img', { name: 'Attacker 6, defender 6, Tie — defender wins, Attacker −1' })).toHaveAttribute('data-result', 'loss')
    const result = screen.getByLabelText('Drop In dice results')
    expect(result.querySelector('[data-role="attacker"] .r1-die[data-lost="true"]')).toBeInTheDocument()
    expect(result.querySelector('[data-role="attacker"] [data-result="unpaired"] .r1-die[data-lost="false"]')).toBeInTheDocument()
})


test('one control dock survives normal, conquest, recovery and blocked action modes', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const { rerender } = render(<R1Controls {...props}/>)
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const identity = within(dock).getByRole('group', { name: /Your resources: Player 1/ })
    expect(dock).toContainElement(screen.getByRole('button', { name: 'Drop In' }))
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    expect(dock.querySelector('.sk-personal-cards')).toBeNull()
    expect(dock.querySelectorAll('.r1-glass')).toHaveLength(0)
    G.currentMove = 'swap_card'
    G.turn = 2
    G.moved = true
    rerender(<R1Controls {...props}/>)
    expect(dock).toContainElement(screen.getByRole('button', { name: 'End turn' }))
    expect(dock).toContainElement(screen.getByRole('button', { name: 'Drop In' }))
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    G.currentMove = 'recover'
    G.players[0].energy = 0
    rerender(<R1Controls {...props}/>)
    expect(dock).toContainElement(screen.getByRole('group', { name: 'Recovery options' }))
    const recovery = within(dock).getByRole('group', { name: 'Recovery options' })
    expect(within(recovery).getByRole('button', { name: /^(Show|Hide) cards$/ })).toBeInTheDocument()
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    expect(dock.querySelector('.r1-action-bar')).toBeNull()
    expect(within(recovery).getByRole('button', { name: 'Recover free (1 energy)' })).toBeEnabled()
    expect(screen.getByRole('group', { name: 'Player control dock' })).toBe(dock)
    expect(within(dock).getByRole('group', { name: /Your resources: Player 1/ })).toBe(identity)
    rerender(<R1Controls {...props} actionsLocked/>)
    expect(screen.getByRole('group', { name: 'Player control dock' })).toBe(dock)
    expect(dock.querySelector('.sk-personal-cards')).toBeNull()
    expect(within(dock).getByRole('button', { name: 'Show cards' })).toBeInTheDocument()
    expect(within(dock).queryByRole('group', { name: 'Recovery options' })).not.toBeInTheDocument()
    expect(dock.querySelectorAll('.r1-glass')).toHaveLength(0)
})


test.each([['Fixed', setupR1], ['Dynamic', setupAdaptiveR1]])('current %s conquest keeps the same Dice result command in the deck', (_, setup) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setup(ctx)
    G.turn = 2
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = { targetPlayerId: 1, resumeMove: 'use_card' }
    G.atkDices = [6]
    G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const moves = { resolveSwap: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), viewerPlayerId: 0 }
    render(<SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>)
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const core = dock.querySelector('.sk-surfboard-core')
    const dice = within(core).getByRole('button', { name: 'Dice result' })
    expect(dice).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    const decision = screen.getByRole('group', { name: 'Position conquest' })
    expect(decision).toHaveAttribute('data-compact', 'true')
    expect(decision).not.toContainElement(dice)
    expect(dock.querySelector('.sk-surfboard-core')).toBe(core)
    expect(core.querySelector('.sk-surfboard-actions')).toContainElement(dice)
    expect(screen.getAllByRole('button', { name: 'Dice result' })).toEqual([dice])
    expect(dice).toHaveAttribute('aria-expanded', 'false')
    expect(dice).toBeEnabled()
    expect(core.querySelector('.sk-personal-cards')).toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(within(core).queryByRole('button', { name: 'Drop In' })).not.toBeInTheDocument()
    expect(within(core).queryByRole('button', { name: 'End turn' })).not.toBeInTheDocument()
    fireEvent.click(dice)
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    expect(dice).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('group', { name: 'Position conquest' })).toHaveAttribute('data-compact', 'false')
    fireEvent.click(dice)
    expect(dice).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    const compact = screen.getByRole('group', { name: 'Position conquest' })
    fireEvent.click(within(compact).getByRole('button', { name: 'Swap positions' }))
    fireEvent.click(within(compact).getByRole('button', { name: 'Stay' }))
    expect(moves.resolveSwap.mock.calls).toEqual([[true], [false]])
})

test('surfboard core persists while recovery and post-movement actions change', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    const moves = { recover: jest.fn(), useCard: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), initialHandOpen: false }
    const frame = () => <SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const core = dock.querySelector('.sk-surfboard-core')
    const inventory = core.querySelector('.sk-surfboard-inventory')
    const tray = dock.querySelector('.sk-surfboard-tray')
    const identity = screen.getByRole('button', { name: /Focus camera on Player 1,/ })
    expect(core.querySelector('.sk-personal-resources')).toBeNull()
    expect(within(inventory).getByRole('button', { name: 'Show cards' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    expect(tray).toBeEmptyDOMElement()
    G.currentMove = 'swap_attack'
    G.turn = 2
    G.moved = true
    rerender(frame())
    expect(core.querySelector('.sk-surfboard-finish')).toContainElement(screen.getByRole('button', { name: 'End turn' }))
    G.currentMove = 'recover'
    G.players[0].energy = 0
    rerender(frame())
    expect(dock.querySelector('.sk-surfboard-core')).toBe(core)
    expect(core.querySelector('.sk-surfboard-finish')).toBeNull()
    expect(screen.getByRole('button', { name: /Focus camera on Player 1,/ })).toBe(identity)
    expect(core.querySelector('.sk-surfboard-actions')).toContainElement(screen.getByRole('group', { name: 'Recovery options' }))
    expect(tray).not.toContainElement(screen.getByRole('group', { name: 'Recovery options' }))
    expect(within(inventory).getByRole('button', { name: /^(Show|Hide) cards$/ })).toBeInTheDocument()
    expect(within(dock).getAllByRole('button', { name: /^(Show|Hide) cards$/ })).toHaveLength(1)
    fireEvent.click(within(core.querySelector('.sk-surfboard-actions')).getByRole('button', { name: 'Recover free (1 energy)' }))
    expect(moves.recover).toHaveBeenCalledTimes(1)
})

test('initial read-only inspection is private and can be closed normally', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Stone')]
    G.players[1].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    const moves = { useCard: jest.fn() }
    render(<SurfboardHudContext.Provider value={true}><R1Controls G={G} ctx={ctx} moves={moves} selection={null}
        setSelection={jest.fn()} onTarget={jest.fn()} viewerPlayerId={1} initialHandOpen initialInspectionIndex={0}/></SurfboardHudContext.Provider>)
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const hand = screen.getByRole('group', { name: 'Player 2 hand' })
    expect(dock.querySelector('.sk-surfboard-turn-context')).toBeNull()
    expect(dock.querySelector('.sk-personal-resources')).toBeNull()
    expect(dock.querySelector('.sk-surfboard-core')).toHaveAttribute('data-compact', 'true')
    expect(within(dock).queryByRole('button', { name: 'Drop In' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Focus camera on Player 2,.*You/ })).toBeInTheDocument()
    expect(hand).toHaveTextContent('Amulet')
    expect(hand).not.toHaveTextContent('Stone')
    expect(screen.getByRole('status', { name: 'Card information' })).toHaveTextContent('Amulet')
    expect(moves.useCard).not.toHaveBeenCalled()
    fireEvent.click(within(dock).getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByRole('group', { name: 'Player 2 hand' })).not.toBeInTheDocument()
})


test('current surfboard empty active hand is closed and disabled until a card is gained', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].cards = []
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), viewerPlayerId: 0 }
    const frame = () => <SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const toggle = within(dock).getByRole('button', { name: 'Show cards' })
    expect(toggle).toBeDisabled()
    expect(toggle.querySelector('.r1-hand-count')).toHaveTextContent(/^0$/)
    expect(toggle.querySelector('.r1-hand-toggle-chevron')).toBeNull()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    rerender(frame())
    expect(within(dock).getByRole('button', { name: /^(Show|Hide) cards$/ })).toBeEnabled()
    G.players[0].cards = []
    rerender(frame())
    expect(within(dock).getByRole('button', { name: 'Show cards' })).toBeDisabled()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
})


test.each([['Fixed', setupR1, false], ['Dynamic', setupAdaptiveR1, true]])('current %s hand collapses during targeting and can reopen without cancelling', (_, setup, adaptive) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setup(ctx)
    const deck = createR1Deck(adaptive)
    G.turn = 2
    G.players[0].energy = 2
    G.players[0].cards = ['Stone', 'Energy x2', 'Amulet'].map(name => deck.find(card => card.Name === name))
    const moves = { useCard: jest.fn(), pass: jest.fn() }
    const setSelection = jest.fn()
    const onTarget = jest.fn()
    const frame = selection => <SurfboardHudContext.Provider value={true}><R1Controls G={G} ctx={ctx} moves={moves} selection={selection}
        setSelection={setSelection} onTarget={onTarget} viewerPlayerId={0}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame(null))
    const hand = () => screen.getByLabelText('Player 1 hand')
    const stone = () => within(hand()).getByRole('button', { name: /Stone/ })
    const energy = () => within(hand()).getByRole('button', { name: /Energy x2/ })
    expect(stone()).toHaveAttribute('aria-disabled', 'false')
    fireEvent.click(stone())
    expect(setSelection).toHaveBeenLastCalledWith({ kind: 'card', index: 0 })
    rerender(frame({ kind: 'card', index: 0 }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show cards' })).toHaveAttribute('aria-expanded', 'false')
    const cardPanel = screen.getByLabelText('Card information')
    expect(cardPanel).toHaveAttribute('data-selected', 'true')
    expect(cardPanel).toHaveAttribute('data-expanded', 'false')
    const disclosure = within(cardPanel).getByRole('button', { name: 'Details' })
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')
    const close = within(cardPanel).getByRole('button', { name: 'Deselect card' })
    expect(disclosure.nextElementSibling).toBe(close)
    expect(disclosure.querySelector('path')).toHaveAttribute('d', 'M6 12h12M12 6v12')
    expect(disclosure).not.toContainElement(within(cardPanel).getByRole('status'))
    expect(within(cardPanel).getByRole('status')).toHaveTextContent('Select a hex')
    expect(within(cardPanel).queryByRole('button', { name: /Select hex / })).not.toBeInTheDocument()
    setSelection.mockClear()
    fireEvent.click(disclosure)
    expect(disclosure).toHaveAttribute('aria-expanded', 'true')
    expect(disclosure.querySelector('path')).toHaveAttribute('d', 'M6 12h12')
    expect(disclosure.nextElementSibling).toBe(close)
    const targetPickerSummary = within(cardPanel).getByLabelText('Choose target hex by number')
    expect(targetPickerSummary).toBeVisible()
    expect(targetPickerSummary.closest('details')).not.toHaveAttribute('open')
    fireEvent.click(disclosure)
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')
    expect(targetPickerSummary).not.toBeVisible()
    expect(setSelection).not.toHaveBeenCalled()
    expect(onTarget).not.toHaveBeenCalled()
    expect(moves.useCard).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    expect(stone()).toHaveAttribute('aria-pressed', 'true')
    expect(within(hand()).getAllByRole('button')).toHaveLength(3)
    expect(setSelection).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Hide cards' }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Card information')).toHaveAttribute('data-selected', 'true')
    expect(setSelection).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Show cards' }))
    fireEvent.mouseEnter(energy())
    expect(screen.getByLabelText('Card information')).toHaveTextContent('Energy x2')
    fireEvent.mouseLeave(energy())
    expect(screen.getByLabelText('Card information')).toHaveTextContent('Stone')
    fireEvent.click(energy())
    expect(setSelection).toHaveBeenLastCalledWith({ kind: 'card', index: 1 })
    rerender(frame({ kind: 'card', index: 1 }))
    expect(energy()).toHaveAttribute('aria-pressed', 'true')
    expect(stone()).toHaveAttribute('aria-pressed', 'false')
    expect(within(screen.getByLabelText('Card information')).getByRole('button', { name: 'Use card' })).toBeVisible()
    expect(within(hand()).getAllByRole('button')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Deselect card' }))
    expect(setSelection).toHaveBeenLastCalledWith(null)
    rerender(frame(null))
    expect(screen.queryByLabelText('Card information')).not.toBeInTheDocument()
    fireEvent.click(stone())
    rerender(frame({ kind: 'card', index: 0 }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Deselect card' }))
    expect(setSelection).toHaveBeenLastCalledWith(null)
    rerender(frame(null))
    expect(screen.queryByLabelText('Card information')).not.toBeInTheDocument()
    expect(within(hand()).getAllByRole('button')).toHaveLength(3)
    expect(G.players[0].cards).toHaveLength(3)
    expect(moves.useCard).not.toHaveBeenCalled()
    expect(moves.pass).not.toHaveBeenCalled()
    expect(onTarget).not.toHaveBeenCalled()
})

test.each([['Fixed', setupR1], ['Dynamic', setupAdaptiveR1]])('current %s movement is a reversible command, not a move dispatch', (_, setup) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setup(ctx)
    G.turn = 2
    G.players[0].energy = 4
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    G.players[1].cellPosition = r1MoveTargets({...G, currentMove:'maneuver'}, ctx)[0]
    const moves = {quickManeuver:jest.fn(), maneuver:jest.fn(), pass:jest.fn(), dropIn:jest.fn(), useCard:jest.fn()}
    const props = { G, ctx, moves, setSelection:jest.fn(), onTarget:jest.fn(), initialHandOpen:false, viewerPlayerId:0 }
    const frame = selection => <SurfboardHudContext.Provider value={true}><R1Controls {...props} selection={selection}/></SurfboardHudContext.Provider>
    const {rerender} = render(frame(null))
    const dock = screen.getByRole('group',{name:'Player control dock'})
    const core = dock.querySelector('.sk-surfboard-core')
    const move = within(core).getByRole('button',{name:'Move'})
    expect(core.querySelector('.sk-surfboard-finish')).toContainElement(move)
    expect(move).toHaveAttribute('aria-pressed','false')
    expect(within(dock).queryByText('Select a hex')).not.toBeInTheDocument()
    fireEvent.click(move)
    expect(props.setSelection).toHaveBeenLastCalledWith({kind:'move'})
    rerender(frame({kind:'move'}))
    expect(move).toHaveAttribute('aria-pressed','true')
    const hint = within(dock).getByText('Select a hex')
    expect(dock.querySelector('.sk-surfboard-tray')).toContainElement(hint)
    expect(core).not.toContainElement(hint)
    expect(hint.querySelector('[data-icon="hex"]')).toBeInTheDocument()
    expect(within(core).getByRole('button',{name:'Drop In'})).toBeEnabled()
    fireEvent.click(within(core).getByRole('button',{name:'Drop In'}))
    expect(props.setSelection).toHaveBeenLastCalledWith(expect.objectContaining({kind:'drop'}))
    rerender(frame({kind:'drop',diceCount:1}))
    expect(move).toHaveAttribute('aria-pressed','false')
    expect(within(dock).queryByText('Select a hex')).not.toBeInTheDocument()
    fireEvent.click(move)
    expect(props.setSelection).toHaveBeenLastCalledWith({kind:'move'})
    rerender(frame({kind:'move'}))
    fireEvent.click(move)
    expect(props.setSelection).toHaveBeenLastCalledWith(null)
    rerender(frame(null))
    expect(move).toHaveAttribute('aria-pressed','false')
    expect(within(dock).queryByText('Select a hex')).not.toBeInTheDocument()
    for (const [phase, label] of [['current_first','Choose first hex · 1/2'],['current_second','Choose final hex · 2/2']]) {
        G.currentMove = phase
        rerender(frame(null))
        expect(move).toHaveAttribute('aria-pressed','true')
        expect(move).toHaveAttribute('aria-disabled','true')
        expect(within(dock).getByText(label)).toHaveAttribute('data-required','true')
        props.setSelection.mockClear()
        fireEvent.click(move)
        expect(props.setSelection).not.toHaveBeenCalled()
        expect(within(core).queryByRole('button',{name:'Drop In'})).not.toBeInTheDocument()
        expect(within(core).queryByRole('button',{name:'End turn'})).not.toBeInTheDocument()
    }
    G.currentMove = 'swap_attack'
    G.moved = true
    rerender(frame(null))
    expect(within(core).queryByRole('button',{name:'Move'})).not.toBeInTheDocument()
    expect(within(core).getByRole('button',{name:'End turn'})).toBeEnabled()
    for (const mock of Object.values(moves)) expect(mock).not.toHaveBeenCalled()
})

test('current surfboard keeps temporarily unavailable Drop In visible without allowing attacks', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[1].cellPosition = 14
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const frame = () => <SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    expect(within(dock).queryByRole('button', { name: 'Drop In' })).not.toBeInTheDocument()
    expect(within(dock).queryByText('Select a hex')).not.toBeInTheDocument()
    expect(within(dock).getByRole('button', {name:'Move'})).toHaveAttribute('aria-pressed','false')
    G.turn = 2
    rerender(frame())
    expect(within(dock).getByRole('button', { name: 'Drop In' })).toBeEnabled()
    const attack = within(dock).getByRole('button', { name: 'Drop In' })
    G.players[0].energy = 1
    rerender(frame())
    expect(within(dock).getByRole('button', { name: 'Drop In' })).toBe(attack)
    expect(attack).toHaveAttribute('aria-disabled', 'true')
    expect(attack).toHaveAccessibleDescription('Drop In requires at least 2 energy.')
    fireEvent.click(attack)
    expect(dock.querySelector('.sk-attack-blocked-explanation')).toHaveTextContent('Drop In requires at least 2 energy.')
    expect(dock.querySelector('.sk-surfboard-tray')).toContainElement(dock.querySelector('.sk-attack-blocked-explanation'))
    expect(props.setSelection).not.toHaveBeenCalled()
    G.players[0].energy = 3
    rerender(frame())
    expect(attack).not.toHaveAttribute('aria-disabled')
    expect(dock.querySelector('.sk-attack-blocked-explanation')).toBeNull()
    fireEvent.click(attack)
    expect(props.setSelection).toHaveBeenCalledWith({kind:'drop',diceCount:2})
    G.currentMove = 'current_first'
    rerender(frame())
    expect(within(dock).queryByRole('button', {name:'Drop In'})).not.toBeInTheDocument()
})


test.each([['Fixed', setupR1], ['Dynamic', setupAdaptiveR1]])('current %s surfboard switches contextual panels without removing the attack, dice or finish commands', (_, setup) => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setup(ctx)
    G.turn = 2
    G.currentMove = 'swap_attack'
    G.moved = true
    G.players[0].energy = 4
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Amulet')]
    const targetCell = r1MoveTargets({...G, currentMove:'maneuver'}, ctx)[0]
    expect(targetCell).toBeDefined()
    G.players[1].cellPosition = targetCell
    G.atkDices = [4]
    G.defDices = [2]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 0, defenderLoss: 1 }
    const props = { G, ctx, moves: { pass: jest.fn(), dropIn: jest.fn() }, selection: null, setSelection: jest.fn(), onTarget: jest.fn() }
    const frame = selection => <SurfboardHudContext.Provider value={true}><R1Controls {...props} selection={selection}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame(null))
    const dock = screen.getByRole('group', { name: 'Player control dock' })
    const dice = () => within(dock).getByRole('button', { name: 'Dice result' })
    expect(dice().querySelector('img')).toHaveAttribute('src', expect.stringContaining('dice-command-reference.webp'))
    expect(dice()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    fireEvent.click(dice())
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(dice()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(dice())
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    fireEvent.click(within(dock).getByRole('button', { name: 'Show cards' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(dice())
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(dock.querySelector('.sk-surfboard-finish')).toContainElement(within(dock).getByRole('button', { name: 'End turn' }))
    expect(within(dock).getByRole('button', { name: 'End turn' })).toHaveTextContent('')
    expect(dock.querySelector('.sk-surfboard-actions')).toContainElement(dice())
    const attack = () => within(dock).getByRole('button', { name: 'Drop In' })
    const finish = () => within(dock).getByRole('button', { name: 'End turn' })
    const core = dock.querySelector('.sk-surfboard-core')
    const slots = () => [...core.querySelectorAll('button')].map(button => button.className)
    const previousSlots = slots()
    expect(attack()).toBeEnabled()
    fireEvent.click(attack())
    rerender(frame({ kind: 'drop', diceCount: 1 }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(finish()).toBeEnabled()
    expect(within(dock).getByRole('button', { name: 'Show cards' })).toBeEnabled()
    expect(dice()).toBeEnabled()
    expect(dice()).toHaveAttribute('aria-expanded', 'false')
    expect(attack()).toHaveAttribute('aria-pressed', 'true')
    expect(attack().querySelector('img')).toHaveAttribute('src', expect.stringContaining('attack-command-reference.webp'))
    expect(screen.getByText('Choose an opponent')).toBeInTheDocument()
    expect(within(dock).queryByText('Choose an opponent')).not.toBeInTheDocument()
    expect(slots()).toEqual(previousSlots)
    props.setSelection.mockClear()
    fireEvent.click(dice())
    expect(props.setSelection.mock.calls).toEqual([[null]])
    rerender(frame(null))
    expect(screen.queryByText('Choose an opponent')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    fireEvent.click(attack())
    rerender(frame({ kind: 'drop', diceCount: 1 }))
    fireEvent.click(screen.getByRole('button', { name: 'Close attack selection' }))
    rerender(frame(null))
    expect(dice()).toBeEnabled()
    expect(screen.queryByText('Choose an opponent')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    fireEvent.click(within(dock).getByRole('button', { name: 'Show cards' }))
    expect(screen.getByLabelText('Player 1 hand')).toBeInTheDocument()
    fireEvent.click(attack())
    rerender(frame({ kind: 'drop', diceCount: 1 }))
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(within(dock).getByRole('button', { name: 'Show cards' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Choose an opponent')).toBeInTheDocument()
    expect(slots()).toEqual(previousSlots)
    rerender(frame({ kind: 'drop', diceCount: 1, targetPlayerId: 1, targetCell }))
    expect(screen.getByRole('group', { name: 'Attack dice' })).toBeInTheDocument()
    expect(screen.queryByText('Choose an opponent', { selector: 'strong' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(slots()).toEqual(previousSlots)
    expect(dice()).toBeEnabled()
    props.setSelection.mockClear()
    fireEvent.click(dice())
    expect(props.setSelection.mock.calls).toEqual([[null]])
    rerender(frame(null))
    expect(screen.queryByText('Choose an opponent')).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Attack dice' })).toHaveClass('r1-repeat-dice')
    expect(screen.queryByLabelText('Player 1 hand')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    expect(dice()).toHaveAttribute('aria-expanded', 'true')
    expect(attack()).toHaveAttribute('aria-pressed', 'false')
    expect(finish()).toBeEnabled()
    expect(slots()).toEqual(previousSlots)
    // Both optional targeting steps allow legal End turn, without attacking.
    for (const selection of [{kind:'drop',diceCount:1}, {kind:'drop',diceCount:1,targetPlayerId:1,targetCell}]) {
        fireEvent.click(attack())
        rerender(frame(selection))
        props.setSelection.mockClear()
        props.moves.pass.mockClear()
        expect(finish()).toBeEnabled()
        fireEvent.click(finish())
        expect(props.setSelection.mock.calls).toEqual([[null]])
        expect(props.moves.pass).toHaveBeenCalledTimes(1)
        expect(props.moves.dropIn).not.toHaveBeenCalled()
        rerender(frame(null))
    }
})


test('current Lifeguard shortcut uses the original card artwork and energy effect', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.players[0].energy = 0
    G.players[0].cards = [createR1Deck().find(card => card.Name === 'Lifeguard float')]
    G.currentMove = 'recover'
    const moves = { useCard: jest.fn(index => useR1Card(G, ctx, index)), recover: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), viewerPlayerId: 0 }
    const frame = () => <SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>
    const { rerender } = render(frame())
    const button = screen.getByRole('button', { name: 'Use Lifeguard float (3 energy)' })
    const free = screen.getByRole('button', { name: 'Recover free (1 energy)' })
    expect(free).toHaveClass('sk-recovery-option')
    expect(button).toHaveClass('sk-recovery-option')
    expect(free).toHaveAttribute('data-recovery-source', 'free')
    expect(button).toHaveAttribute('data-recovery-source', 'card')
    expect(free).toHaveAttribute('data-card-variant', 'compact')
    expect(free).toHaveAttribute('data-energy-placement', 'bottom')
    expect(button).toHaveAttribute('data-energy-placement', 'bottom')
    expect(free.querySelector(':scope > .sk-card-family')).toHaveAttribute('data-family', 'recovery')
    expect(button.querySelector('.sk-compact-card-footer .sk-recovery-energy').textContent).toBe('')
    expect(button.querySelectorAll('.sk-compact-card-footer .sk-recovery-energy svg')).toHaveLength(3)
    expect(button.querySelector('.sk-compact-card-header')).not.toBeInTheDocument()
    expect(button).toHaveAttribute('data-card-variant', 'compact')
    expect(free.querySelector('img.r1-card-thumbnail')).toHaveAttribute('src', expect.stringContaining('recovery.webp'))
    expect(free.querySelector('.sk-recovery-energy').textContent).toBe('')
    expect(free.querySelectorAll('.sk-recovery-energy svg')).toHaveLength(1)
    expect(createR1Deck().some(card => card.Name === 'Recovery')).toBe(false)
    expect(createR1Deck(true).some(card => card.Name === 'Recovery')).toBe(false)
    const art = button.querySelector('img.r1-card-thumbnail')
    expect(art).toHaveAttribute('src', expect.stringContaining('lifeguardfloat.webp'))
    expect(art).toHaveAttribute('alt', '')
    expect(button.querySelector('.sk-recovery-energy').textContent).toBe('')
    expect(button.querySelectorAll('.sk-recovery-energy svg')).toHaveLength(3)
    fireEvent.click(button)
    expect(moves.useCard).toHaveBeenCalledWith(0)
    expect(G.players[0].energy).toBe(3)
    expect(G.players[0].cards).toHaveLength(0)
    rerender(frame())
    expect(screen.queryByRole('button', { name: 'Use Lifeguard float (3 energy)' })).not.toBeInTheDocument()
})

test('current free recovery preserves real cards even when card-funded recovery is available', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    const card = createR1Deck().find(entry => entry.Name === 'Lifeguard float')
    G.players[0].energy = 0
    G.players[0].cards = [card]
    G.currentMove = 'recover'
    const moves = { recover: jest.fn(() => recoverR1(G, ctx)), useCard: jest.fn() }
    const props = { G, ctx, moves, selection: null, setSelection: jest.fn(), onTarget: jest.fn(), viewerPlayerId: 0 }
    render(<SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>)
    fireEvent.click(screen.getByRole('button', { name: 'Recover free (1 energy)' }))
    expect(moves.recover).toHaveBeenCalledTimes(1)
    expect(moves.useCard).not.toHaveBeenCalled()
    expect(G.players[0].energy).toBe(1)
    expect(G.players[0].cards).toEqual([card])
})

test('current inspection can present one structured recovery outcome without changing the hand', () => {
    const ctx = { numPlayers: 2, currentPlayer:'0', random:{Number:()=>0,Shuffle:xs=>xs.slice()} }
    const G = setupR1(ctx)
    G.players[0].cards = [createR1Deck().find(card=>card.Name==='Lifeguard float')]
    G.players[0].energy = 0
    G.currentMove = 'recover'
    expect(getR1CardFeedback(G,ctx,0).energyChange).toEqual({from:0,to:3})
    expect(G.players[0].energy).toBe(0)
    expect(G.players[0].cards).toHaveLength(1)
})

test.each([
    ['Fixed',setupR1,'kept','Position kept'],
    ['Fixed',setupR1,'swapped','Positions swapped'],
    ['Dynamic',setupAdaptiveR1,'kept','Position kept'],
    ['Dynamic',setupAdaptiveR1,'swapped','Positions swapped'],
])('%s (%p) reopens the resolved %s conquest without decision buttons', (_,setup,outcome,label) => {
    const ctx = {numPlayers:2,currentPlayer:'0',random:{Number:()=>0,Shuffle:xs=>xs.slice()}}
    const G = setup(ctx)
    G.turn = 2
    G.players[0].cards = [createR1Deck().find(card=>card.Name==='Amulet')]
    G.players[1].energy = 0
    G.currentMove = 'swap_choice'
    G.pendingSwap = {targetPlayerId:1,resumeMove:'use_card'}
    G.atkDices = [4,1]
    G.defDices = [1]
    G.dropResult = {id:1,attackerId:0,defenderId:1,attackerLoss:0,defenderLoss:1}
    const moves = {resolveSwap:jest.fn()}
    const props = {G,ctx,moves,selection:null,setSelection:jest.fn(),onTarget:jest.fn(),viewerPlayerId:0,initialHandOpen:false}
    const frame = () => <SurfboardHudContext.Provider value={true}><R1Controls {...props}/></SurfboardHudContext.Provider>
    const {rerender} = render(frame())
    const dice = () => screen.getByRole('button',{name:'Dice result'})
    fireEvent.click(dice())
    expect(screen.queryByText(label)).not.toBeInTheDocument()
    const choice = screen.getByRole('group',{name:'Position conquest'})
    fireEvent.click(within(choice).getByRole('button',{name:outcome==='kept'?'Stay':'Swap positions'}))
    expect(moves.resolveSwap).toHaveBeenCalledWith(outcome==='swapped')
    G.pendingSwap = null
    G.currentMove = outcome==='kept'?'use_card':'swap_card'
    G.moved = outcome==='swapped'
    G.dropResult = {...G.dropResult,conquestOutcome:outcome}
    rerender(frame())
    expect(dice()).toHaveAttribute('aria-expanded','false')
    expect(screen.queryByRole('group',{name:'Position conquest'})).not.toBeInTheDocument()
    fireEvent.click(dice())
    expect(screen.getByText(label).closest('.r1-conquest-outcome')).toHaveAttribute('data-outcome',outcome)
    expect(screen.queryByRole('button', { name: 'Back from dice result' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close dice result' })).toBeEnabled()
    expect(screen.queryByRole('button',{name:'Stay'})).not.toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Swap positions'})).not.toBeInTheDocument()
    fireEvent.click(dice())
    expect(screen.queryByText(label)).not.toBeInTheDocument()
    fireEvent.click(dice())
    expect(screen.getByText(label)).toBeInTheDocument()
    G.dropResult = {...G.dropResult,id:2}
    delete G.dropResult.conquestOutcome
    rerender(frame())
    expect(screen.queryByText(label)).not.toBeInTheDocument()
    expect(moves.resolveSwap).toHaveBeenCalledTimes(1)
})

test.each([true,false])('live tabletop results automatically show recorded dice after confrontation (repeat eligible: %s)', canRepeat => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.turn = 2; G.players[0].energy = canRepeat ? 3 : 1; G.players[1].cellPosition = 14
    G.atkDices = [3]; G.defDices = [3]
    G.dropResult = { id: 1, attackerId: 0, defenderId: 1, attackerLoss: 1, defenderLoss: 0 }
    const onRepeatDrop = jest.fn()
    const props = { G, ctx, moves: {}, selection: null, setSelection: jest.fn(), onRepeatDrop, onTarget: jest.fn(), viewerPlayerId: 0, tabletopResults: true }
    const frame = combatAnimating => <SurfboardHudContext.Provider value={true}><R1Controls {...props} combatAnimating={combatAnimating}/></SurfboardHudContext.Provider>
    const {rerender}=render(frame(true))
    expect(screen.queryByRole('button', { name: 'Attack again' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    rerender(frame(false))
    const dice = screen.getByRole('button', { name: 'Dice result' })
    expect(dice).toHaveAttribute('aria-expanded','true')
    expect(screen.getByLabelText('Drop In dice results')).toBeInTheDocument()
    if (canRepeat) expect(screen.getByRole('button', { name: 'Attack again' })).toBeEnabled()
    else expect(screen.queryByRole('button', { name: 'Attack again' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back from dice result' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close dice result' }))
    expect(screen.queryByLabelText('Drop In dice results')).not.toBeInTheDocument()
    expect(onRepeatDrop).not.toHaveBeenCalled()
})

test('surfboard terrain messages retain status semantics without legacy glass', () => {
    const ctx = { numPlayers: 2, currentPlayer: '0', random: { Number: () => 0, Shuffle: xs => xs.slice() } }
    const G = setupR1(ctx)
    G.message = 'Big wave: Player 1 loses 2 energy.'
    const { container } = render(<SurfboardHudContext.Provider value={true}>
        <R1Controls initialHandOpen={false} G={G} ctx={ctx} moves={{}} selection={null} setSelection={() => {}} onTarget={() => {}} />
    </SurfboardHudContext.Provider>)
    const notice = container.querySelector('.sk-surfboard-message')
    expect(notice).toHaveTextContent(G.message)
    expect(notice).toHaveAttribute('role', 'status')
    expect(notice).not.toHaveClass('r1-glass')
})
