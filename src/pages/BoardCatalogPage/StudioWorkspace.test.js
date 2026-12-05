import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BoardCatalogPage from './index'

jest.mock('../../map/views/Board3D/Board3D', () => {
  const React = require('react')
  return function MockBoard({ studioProfile, onStudioReady, onCellSelect, snapshot }) {
    React.useEffect(() => { onStudioReady?.(true) }, [onStudioReady])
    return <div data-testid="mock-board">{studioProfile ? studioProfile.character : 'catalog'}<span data-testid="mock-players">{JSON.stringify(snapshot.players)}</span><span data-testid="mock-cue">{JSON.stringify(snapshot.cardVisualEvent || null)}</span>{[1, 2, 3, 51].map(id => <button key={id} type="button" onClick={() => onCellSelect(id)}>Test hex {id}</button>)}</div>
  }
})

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }))
})

test('searches across categories, selects the effect and keeps only its playback action', () => {
  render(<MemoryRouter><BoardCatalogPage animationStudio /></MemoryRouter>)
  const library = within(screen.getByRole('complementary', { name: 'Animation library' }))
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Tsunami' } })
  fireEvent.click(library.getByRole('button', { name: 'Tsunami' }))
  expect(screen.getByRole('button', { name: /Play Tsunami/ })).toBeEnabled()
  expect(screen.queryByRole('button', { name: /Play fall/ })).not.toBeInTheDocument()
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'not an effect' } })
  expect(library.getByText('No matching animations.')).toBeInTheDocument()
})

test('opens the victory library and keeps preview appearance when returning to the board', () => {
  render(<MemoryRouter><BoardCatalogPage animationStudio /></MemoryRouter>)
  fireEvent.click(screen.getByText('Appearance · Surfer 1'))
  fireEvent.change(screen.getByLabelText('Character'), { target: { value: 'female' } })
  fireEvent.click(screen.getByRole('button', { name: /Victory 5/ }))
  expect(screen.getByRole('slider', { name: 'Victory timeline' })).toBeInTheDocument()
  expect(screen.getByTestId('mock-board')).toHaveTextContent('female')
  fireEvent.change(screen.getByLabelText('Surfboard'), { target: { value: 'longboard' } })
  fireEvent.click(screen.getByRole('button', { name: /Animation Studio/ }))
  fireEvent.click(screen.getByText('Appearance · Surfer 1'))
  expect(screen.getByLabelText('Surfboard')).toHaveValue('longboard')
  expect(localStorage.getItem('surf-king-local-surfer-profiles-v1')).toBeNull()
})

test('the regular catalog retains its original placement tools', () => {
  render(<MemoryRouter><BoardCatalogPage /></MemoryRouter>)
  expect(screen.getByRole('group', { name: 'Catalog tool' })).toBeInTheDocument()
  expect(screen.queryByRole('complementary', { name: 'Animation library' })).not.toBeInTheDocument()
})


test('keeps board management in one place and animation controls contextual', () => {
  render(<MemoryRouter><BoardCatalogPage animationStudio /></MemoryRouter>)
  const inspector = within(screen.getByRole('complementary', { name: 'Animation inspector' }))
  const library = within(screen.getByRole('complementary', { name: 'Animation library' }))
  expect(screen.queryByText('Scene setup & objects')).not.toBeInTheDocument()
  expect(screen.queryByText('Find on the board')).not.toBeInTheDocument()
  expect(library.queryByRole('button', { name: /^Scene/ })).not.toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Reset board' })).toHaveLength(1)
  expect(screen.getAllByRole('button', { name: 'Clear board' })).toHaveLength(1)
  expect(screen.queryByRole('region', { name: 'Playback controls' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Test hex 51' }))
  expect(screen.getByLabelText('Selected surfer')).toHaveValue('1')
  fireEvent.click(screen.getByRole('button', { name: /Add surfer/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Test hex 2' }))
  expect(screen.getByLabelText('Selected surfer')).toHaveValue('2')
  fireEvent.click(screen.getByRole('button', { name: 'Move surfer' }))
  fireEvent.click(screen.getByRole('button', { name: 'Test hex 3' }))
  expect(JSON.parse(screen.getByTestId('mock-players').textContent)).toEqual(expect.arrayContaining([{ id: '2', cellId: 3, fallen: false, previewProtection: null }]))
  fireEvent.click(screen.getByRole('button', { name: 'Remove object' }))
  fireEvent.click(screen.getByRole('button', { name: 'Test hex 3' }))
  expect(JSON.parse(screen.getByTestId('mock-players').textContent)).toHaveLength(2)
  fireEvent.click(library.getByRole('button', { name: 'Fall off board' }))
  expect(inspector.getAllByRole('button', { name: /Play fall/ })).toHaveLength(1)
  fireEvent.click(library.getByRole('button', { name: /^Cards/ }))
  expect(inspector.queryByText(/^Appearance/)).not.toBeInTheDocument()
  fireEvent.click(library.getByRole('button', { name: 'Hand interaction' }))
  expect(inspector.getByText('Hover, focus or select a card to review the hand animation.')).toBeInTheDocument()
  expect(inspector.queryByRole('button', { name: /Play Sunburn/ })).not.toBeInTheDocument()
  fireEvent.click(library.getByRole('button', { name: /^Environment/ }))
  expect(inspector.getAllByRole('button', { name: /Place Stone/ })).toHaveLength(1)
  expect(inspector.getAllByRole('button', { name: /Play Stone/ })).toHaveLength(1)
})

test('card playback emits a shared cue, blocks repeated Play and resets without leaving a queued effect', () => {
  jest.useFakeTimers()
  try {
    render(<MemoryRouter><BoardCatalogPage animationStudio /></MemoryRouter>)
    const library = within(screen.getByRole('complementary', { name: 'Animation library' }))
    fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Sunburn' } })
    fireEvent.click(library.getByRole('button', { name: 'Sunburn' }))
    fireEvent.click(screen.getByRole('button', { name: /Play Sunburn/ }))
    expect(JSON.parse(screen.getByTestId('mock-cue').textContent)).toMatchObject({
      kind: 'card', name: 'Sunburn', amount: 1, studioPreview: true
    })
    expect(screen.getByRole('button', { name: /Play Sunburn/ })).toBeDisabled()
    act(() => jest.advanceTimersByTime(3000))
    expect(screen.getByRole('button', { name: /Play Sunburn/ })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /Play Sunburn/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Stop preview' }))
    expect(screen.getByTestId('mock-cue')).toHaveTextContent('null')
    expect(screen.getByRole('button', { name: /Play Sunburn/ })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /Play Sunburn/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset board' }))
    expect(screen.getByTestId('mock-cue')).toHaveTextContent('null')
    act(() => jest.advanceTimersByTime(4000))
    expect(screen.getByTestId('mock-cue')).toHaveTextContent('null')
  } finally { jest.useRealTimers() }
})
