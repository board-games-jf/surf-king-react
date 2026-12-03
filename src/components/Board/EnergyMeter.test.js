import React from 'react'
import { render, screen } from '@testing-library/react'
import EnergyMeter from './EnergyMeter'
import PlayerEnergy from './PlayerEnergy'

test.each([4, 5])('shows every valid energy amount for capacity %i', cap => {
    const { rerender } = render(<EnergyMeter energy={0} cap={cap}/>)
    for (let energy = 0; energy <= cap; energy++) {
        rerender(<EnergyMeter energy={energy} cap={cap}/>)
        const meter = screen.getByRole('meter')
        expect(meter).toHaveAttribute('aria-valuemin', '0')
        expect(meter).toHaveAttribute('aria-valuemax', String(cap))
        expect(meter).toHaveAttribute('aria-valuenow', String(energy))
        expect(meter).toHaveTextContent(energy + '/' + cap)
        expect(meter.querySelectorAll('[data-filled]')).toHaveLength(cap)
        expect(meter.querySelectorAll('[data-filled="true"]')).toHaveLength(energy)
    }
})

test('resolved changes distinguish lost and gained segments from current energy', () => {
    const { rerender } = render(<EnergyMeter energy={2} cap={5} lost={2}/>)
    expect(screen.getByRole('meter').querySelectorAll('[data-lost="true"]')).toHaveLength(2)
    rerender(<EnergyMeter energy={4} cap={5} gained={2}/>)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '4')
    expect(screen.getByRole('meter').querySelectorAll('[data-gained="true"]')).toHaveLength(2)
    expect(screen.getByRole('meter').querySelectorAll('[data-lost="true"]')).toHaveLength(0)
})

test('compact and roster adapters preserve the value and reuse the same markup', () => {
    const { rerender, container } = render(<EnergyMeter energy={3} cap={4} density="compact"/>)
    expect(screen.getByRole('meter')).toHaveAttribute('data-density', 'compact')
    rerender(<PlayerEnergy energy={3} cap={4} density="auto"/>)
    expect(screen.queryByRole('meter')).toBeNull()
    expect(container.querySelector('.sk-energy-meter')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.sk-energy-meter')).toHaveTextContent('3/4')
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(4)
})
