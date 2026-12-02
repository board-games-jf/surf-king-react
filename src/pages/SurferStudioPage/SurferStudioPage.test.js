import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { AthleteControls, AthleteCharacterControls, LocalPlayerControls, FreePoseControls, ATHLETE_SAVE_KEY, readAthleteStyle } from '../ArtReviewPage'

beforeEach(() => window.localStorage.clear())

describe('unified athlete creator controls', () => {
  test('defaults to the female asset and restores either selected character and board choices', () => {
    expect(readAthleteStyle().character).toBe('female')
    expect(readAthleteStyle().boardColor).toBe('turquoise')
    window.localStorage.setItem(ATHLETE_SAVE_KEY, JSON.stringify({ character: 'male', boardType: 'fish', boardColor: 'blue' }))
    expect(readAthleteStyle()).toMatchObject({ character: 'male', boardType: 'fish', boardColor: 'blue' })
  })

  test('only exposes real pose and board options; changes reach the viewer callbacks', () => {
    const onPose = jest.fn(), onStyle = jest.fn()
    render(<AthleteControls ready pose="surf" style={readAthleteStyle()} onPose={onPose} onStyle={onStyle} />)
    expect(screen.getByRole('button', { name: 'A surfar' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Em pé' }))
    fireEvent.click(screen.getByRole('button', { name: 'Relaxada' }))
    fireEvent.click(screen.getByRole('button', { name: 'fish' }))
    fireEvent.click(screen.getByRole('button', { name: 'blue' }))
    expect(onPose.mock.calls).toEqual([['standing'], ['relaxed']])
    expect(onStyle.mock.calls).toEqual([['boardType', 'fish'], ['boardColor', 'blue']])
    expect(screen.queryByRole('button', { name: /Modelo antigo|Base GLB|Masculino/i })).toBeNull()
  })

  test('disables changes while the asset is loading', () => {
    const onPose = jest.fn(), onStyle = jest.fn()
    render(<AthleteControls ready={false} pose="surf" style={readAthleteStyle()} onPose={onPose} onStyle={onStyle} />)
    fireEvent.click(screen.getByRole('button', { name: 'Em pé' }))
    expect(onPose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'blue' })).toBeDisabled()
  })
})

describe('approved character selection', () => {
  test('selects both approved characters without a local file upload', () => {
    const onCharacter = jest.fn()
    const { rerender } = render(<AthleteCharacterControls character="female" onCharacter={onCharacter} />)
    expect(screen.getByRole('button', { name: 'Feminina' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Masculino' }))
    expect(onCharacter).toHaveBeenCalledWith('male')
    rerender(<AthleteCharacterControls character="male" onCharacter={onCharacter} />)
    expect(screen.getByRole('button', { name: 'Masculino' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Feminina' }))
    expect(onCharacter).toHaveBeenCalledWith('female')
  })
})


describe('local player selection', () => {
  test('selects one of the seven slots without modifying the athlete appearance', () => {
    const change = jest.fn()
    render(<LocalPlayerControls playerId="0" onPlayerChange={change} />)
    const picker = screen.getByRole('combobox', { name: 'Jogador local' })
    expect(picker.options).toHaveLength(7)
    fireEvent.change(picker, { target: { value: '4' } })
    expect(change).toHaveBeenCalledWith('4')
  })
})

describe('free pose controls', () => {
  test('exposes actual joints and sends independent axis updates and resets', () => {
    const onToggle = jest.fn(), onSelect = jest.fn(), onRotate = jest.fn()
    const onResetJoint = jest.fn(), onResetAll = jest.fn()
    const props = { onToggle, onSelect, onRotate, onResetJoint, onResetAll }
    const { rerender } = render(<FreePoseControls ready={false} pose={null} {...props} />)
    expect(screen.getByRole('button', { name: 'Editar pose livre' })).toBeDisabled()
    rerender(<FreePoseControls ready pose={null} {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar pose livre' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
    rerender(<FreePoseControls ready pose={{
      joints: [{ id: 0, name: 'Hips' }, { id: 1, name: 'RightHand' }],
      selectedId: 0, angles: [10, 0, -30]
    }} {...props} />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Articulação' }), { target: { value: '1' } })
    fireEvent.change(screen.getByRole('slider', { name: 'Rotação Y' }), { target: { value: '75' } })
    fireEvent.click(screen.getByRole('button', { name: 'Repor articulação' }))
    fireEvent.click(screen.getByRole('button', { name: 'Repor pose' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sair da pose livre' }))
    expect(onSelect).toHaveBeenCalledWith(1)
    expect(onRotate).toHaveBeenCalledWith(1, 75)
    expect(onResetJoint).toHaveBeenCalledTimes(1)
    expect(onResetAll).toHaveBeenCalledTimes(1)
    expect(onToggle).toHaveBeenCalledTimes(2)
  })
})

test('hand controls expose both wrists and bilateral presets only when supported', () => {
  const onSelect = jest.fn(), onGesture = jest.fn(), onResetHand = jest.fn()
  const joints = [{ id: 0, name: 'Hips' }, { id: 1, name: 'LeftHand' },
    { id: 2, name: 'RightHand' }, { id: 3, name: 'LeftHandIndex1' }]
  const props = { ready: true, onSelect, onGesture, onResetHand }
  const { rerender } = render(<FreePoseControls {...props} pose={{ joints, selectedId: 0, angles: [0, 0, 0] }}
    fingerRig={{ available: ['Left'] }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Direita' }))
  expect(onSelect).toHaveBeenCalledWith(2)
  expect(screen.getByRole('button', { name: 'Ambas (gestos)' })).toBeDisabled()
  rerender(<FreePoseControls {...props} pose={{ joints, selectedId: 1, angles: [0, 0, 0] }}
    fingerRig={{ available: ['Left'] }} />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Dedo ou pulso' }), { target: { value: '3' } })
  expect(onSelect).toHaveBeenCalledWith(3)
  fireEvent.click(screen.getByRole('button', { name: 'Shaka' }))
  expect(onGesture).toHaveBeenCalledWith('Left', 'shaka', 1)
  rerender(<FreePoseControls {...props} pose={{ joints, selectedId: 1, angles: [0, 0, 0] }}
    fingerRig={{ available: ['Left', 'Right'] }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ambas (gestos)' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Inverter flexão · Direita' }))
  fireEvent.click(screen.getByRole('button', { name: 'Vitória' }))
  expect(onGesture).toHaveBeenCalledWith('Both', 'victory', { Left: 1, Right: -1 })
  fireEvent.click(screen.getByRole('button', { name: 'Repor ambas as mãos' }))
  expect(onResetHand).toHaveBeenCalledWith('Both')
})
