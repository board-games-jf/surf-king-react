import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BoardCatalogPage from './index'

jest.mock('../../map/views/Board3D/Board3D', () => {
  const React = require('react')
  return function MockBoard({ studioProfile, onStudioReady }) {
    React.useEffect(() => { onStudioReady?.(true) }, [onStudioReady])
    return <div data-testid="mock-board">{studioProfile ? studioProfile.character : 'catalog'}</div>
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
