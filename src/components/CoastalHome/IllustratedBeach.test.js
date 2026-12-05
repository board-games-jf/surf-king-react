import React from 'react'
import { act, render, fireEvent } from '@testing-library/react'
import IllustratedBeach from './IllustratedBeach'

describe('Illustrated Home review media', () => {
    let motion, play, pause
    beforeEach(() => {
        motion = { matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }
        window.matchMedia = jest.fn(() => motion)
        play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
        pause = jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    })
    afterEach(() => jest.restoreAllMocks())

    test('selects theme assets, pauses and resumes the local video', () => {
        const { container, rerender } = render(<IllustratedBeach theme="dark"/>)
        const video = container.querySelector('video')
        expect(video.getAttribute('src')).toMatch(/beach-dusk\.mp4$/)
        expect(video.muted).toBe(true)
        expect(video.loop).toBe(true)
        expect(play).toHaveBeenCalled()
        rerender(<IllustratedBeach theme="dark" paused/>)
        expect(pause).toHaveBeenCalled()
        play.mockClear()
        rerender(<IllustratedBeach theme="dark"/>)
        expect(play).toHaveBeenCalled()
    })

    test('keeps the existing background visible until media is available and retains a loaded poster on video failure', () => {
        const { container } = render(<IllustratedBeach/>)
        const layer = container.firstChild
        expect(layer.getAttribute('data-illustrated-ready')).toBe('false')
        fireEvent.load(container.querySelector('img'))
        expect(layer.getAttribute('data-illustrated-ready')).toBe('true')
        fireEvent.error(container.querySelector('video'))
        expect(container.querySelector('video')).toBeNull()
        expect(layer.getAttribute('data-illustrated-ready')).toBe('true')
        fireEvent.error(container.querySelector('img'))
        expect(layer.getAttribute('data-illustrated-ready')).toBe('false')
    })

    test('reduced motion uses only the poster, including live preference changes', () => {
        motion.matches = true
        const { container } = render(<IllustratedBeach/>)
        expect(container.querySelector('video')).toBeNull()
        expect(container.querySelector('img').getAttribute('src')).toMatch(/beach-day\.webp$/)
        const update = motion.addEventListener.mock.calls[0][1]
        act(() => { motion.matches = false; update() })
        expect(container.querySelector('video')).not.toBeNull()
        act(() => { motion.matches = true; update() })
        expect(container.querySelector('video')).toBeNull()
    })
})
