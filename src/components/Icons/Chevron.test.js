import React from 'react'
import { render } from '@testing-library/react'
import Chevron from './Chevron'

test.each([['up', 180], ['down', 0], ['left', 90], ['right', -90]])('chevron %s uses the same geometry and stroke', (direction, rotation) => {
    const { container } = render(<Chevron direction={direction}/>)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveAttribute('width', '16')
    expect(svg).toHaveAttribute('height', '16')
    expect(svg).toHaveAttribute('stroke-width', '2')
    expect(svg).toHaveAttribute('stroke-linecap', 'round')
    expect(svg).toHaveAttribute('stroke-linejoin', 'round')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg.querySelector('path')).toHaveAttribute('d', 'M6 9l6 6 6-6')
    expect(svg.querySelector('path')).toHaveAttribute('transform', 'rotate(' + rotation + ' 12 12)')
})
