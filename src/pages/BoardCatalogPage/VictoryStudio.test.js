import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import VictoryStudio from './VictoryStudio'
import { saveLocalSurferProfile } from '../../map/views/Board3D/localSurferProfiles'

jest.mock('../../map/views/Board3D/Board3D', () => {
  const React = require('react')
  return function MockBoard({ snapshot, studioProfile, onStudioReady }) {
    React.useEffect(() => { onStudioReady(true) }, [onStudioReady])
    return <div data-testid="scene">{JSON.stringify({ snapshot, studioProfile })}</div>
  }
})

const scene = () => JSON.parse(screen.getByTestId('scene').textContent)
let mediaMatches = false
beforeEach(() => {
  localStorage.clear()
  mediaMatches = false
  window.matchMedia = jest.fn(() => ({ matches: mediaMatches, addEventListener: jest.fn(), removeEventListener: jest.fn() }))
  jest.useFakeTimers()
})
afterEach(() => jest.useRealTimers())

test('reuses saved appearance, reveals the name and original emblem, skips and replays without changing profiles', () => {
  saveLocalSurferProfile('2', { character: 'female', boardType: 'longboard' })
  render(<VictoryStudio initialPlayer="2" onClose={jest.fn()} />)
  expect(scene().studioProfile).toEqual({ playerId: '2', character: 'female', boardType: 'longboard' })
  fireEvent.change(screen.getByLabelText('Winner name'), { target: { value: 'Kai' } })
  fireEvent.click(screen.getByRole('button', { name: 'Play victory' }))
  expect(scene().snapshot.studioPhase).toBe('wave')
  act(() => { jest.advanceTimersByTime(1800) })
  expect(scene().snapshot.studioPhase).toBe('arrival')
  act(() => { jest.advanceTimersByTime(1600) })
  expect(scene().snapshot.studioPhase).toBe('celebrate')
  act(() => { jest.advanceTimersByTime(2300) })
  expect(screen.getByText('Kai wins!')).toBeInTheDocument()
  expect(screen.getByAltText('Surf King official crown and wave emblem')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Replay victory' }))
  expect(scene().snapshot.winnerPlayerId).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Skip to result' }))
  expect(scene().snapshot.winnerPlayerId).toBe('2')
  fireEvent.change(screen.getByLabelText('Character'), { target: { value: 'male' } })
  expect(scene().studioProfile.character).toBe('male')
  expect(scene().snapshot.studioPhase).toBe('ready')
  expect(JSON.parse(localStorage.getItem('surf-king-local-surfer-profiles-v1')).players['2'].character).toBe('female')
})

test('reduced motion opens the result and close calls the studio navigation', () => {
  mediaMatches = true
  const close = jest.fn()
  render(<VictoryStudio initialPlayer="0" onClose={close} />)
  fireEvent.click(screen.getByRole('button', { name: 'Play victory' }))
  expect(scene().snapshot.studioPhase).toBe('result')
  expect(screen.getByText('Player 1 wins!')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Animation Studio/ }))
  expect(close).toHaveBeenCalledTimes(1)
})
