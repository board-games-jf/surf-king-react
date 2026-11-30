import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
  jest.useFakeTimers('modern')
  // Use the same monotonic time origin for the frame timestamp and the playhead.
  // jsdom's native rAF may otherwise retain a real clock under fake timers.
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback =>
    window.setTimeout(() => callback(performance.now()), 16))
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => window.clearTimeout(id))
})
afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('reuses saved appearance, reveals the name and original emblem, skips and replays without changing profiles', () => {
  saveLocalSurferProfile('2', { character: 'female', boardType: 'longboard' })
  render(<MemoryRouter><VictoryStudio initialPlayer="2" onClose={jest.fn()} /></MemoryRouter>)
  expect(scene().studioProfile).toEqual({ playerId: '2', character: 'female', boardType: 'longboard' })
  fireEvent.change(screen.getByLabelText('Winner name'), { target: { value: 'Kai' } })
  fireEvent.click(screen.getByRole('button', { name: 'Play victory' }))
  act(() => { jest.advanceTimersByTime(32) })
  expect(scene().snapshot.studioPhase).toBe('wave')
  act(() => { jest.advanceTimersByTime(2400) })
  expect(scene().snapshot.studioPhase).toBe('arrival')
  act(() => { jest.advanceTimersByTime(2000) })
  expect(scene().snapshot.studioPhase).toBe('celebrate')
  act(() => { jest.advanceTimersByTime(4100) })
  expect(screen.getByText('Kai wins!')).toBeInTheDocument()
  expect(screen.getByAltText('Surf King official crown and wave emblem')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Replay victory' }))
  act(() => { jest.advanceTimersByTime(32) })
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
  render(<MemoryRouter><VictoryStudio initialPlayer="0" onClose={close} /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Play victory' }))
  expect(scene().snapshot.studioPhase).toBe('result')
  expect(screen.getByText('Player 1 wins!')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Animation Studio/ }))
  expect(close).toHaveBeenCalledTimes(1)
})

test('timeline seeks directly to a chapter and pause preserves the playhead', () => {
  render(<MemoryRouter><VictoryStudio initialPlayer="0" onClose={jest.fn()} /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Play victory' }))
  act(() => { jest.advanceTimersByTime(650) })
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
  const timeline = screen.getByRole('slider', { name: 'Victory timeline' })
  const value = timeline.value
  act(() => { jest.advanceTimersByTime(1200) })
  expect(timeline.value).toBe(value)
  fireEvent.change(timeline, { target: { value: '5000' } })
  expect(scene().snapshot.studioPhase).toBe('celebrate')
  fireEvent.click(screen.getByRole('button', { name: 'Reveal' }))
  expect(scene().snapshot.studioPhase).toBe('result')
})
