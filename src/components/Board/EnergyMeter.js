import React from 'react'

export default function EnergyMeter({ energy, lost = 0, cap = 5 }) {
    return (
        <div
            className="r1-energy-meter"
            role="meter"
            aria-label="Energy"
            aria-valuemin={0}
            aria-valuemax={cap}
            aria-valuenow={energy}
        >
            {Array.from({ length: cap }, (_, i) => (
                <span
                    key={i}
                    aria-hidden="true"
                    data-filled={i < energy}
                    data-lost={i >= energy && i < energy + lost}
                />
            ))}
            <span className="r1-sr-only">{energy}/{cap} energy</span>
        </div>
    )
}
