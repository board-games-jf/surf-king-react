import React from 'react'
import { FeedbackIcon } from './r1FeedbackVisuals'
import './EnergyMeter.css'

// Current resource and capacity are supplied by the edition. Optional change
// markers describe resolved effects; this component never calculates rules.
export default function EnergyMeter({ energy, cap = 5, lost = 0, gained = 0,
    density = 'full', decorative = false, label = 'Energy', className = '' }) {
    return <span className={['sk-energy-meter', 'r1-energy-meter', className].filter(Boolean).join(' ')}
        data-density={density} data-empty={energy === 0}
        role={decorative ? undefined : 'meter'} aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : label} aria-valuemin={decorative ? undefined : 0}
        aria-valuemax={decorative ? undefined : cap} aria-valuenow={decorative ? undefined : energy}>
        <FeedbackIcon kind="energy"/>
        <span className="sk-energy-segments r1-player-energy-segments" aria-hidden="true">
            {Array.from({ length: cap }, (_, i) => <span key={i} data-filled={i < energy}
                data-lost={i >= energy && i < energy + lost}
                data-gained={i < energy && i >= energy - gained}/>)}
        </span>
        <span className="sk-energy-value">{energy}<span className="sk-energy-cap">/{cap}</span>{!decorative && <span className="r1-sr-only"> energy</span>}</span>
    </span>
}
