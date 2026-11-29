import React from 'react'
import { FeedbackIcon } from './r1FeedbackVisuals'

// Shared visual meter; the parent supplies the accessible resource label.
export default function PlayerEnergy({ energy, cap }) {
    return <span className="r1-player-compact-energy" aria-hidden="true">
        <FeedbackIcon kind="energy"/>
        <span className="r1-player-energy-segments">
            {Array.from({ length: cap }, (_, i) => <span key={i} data-filled={i < energy}/>)}
        </span>
        {energy}/{cap}
    </span>
}
