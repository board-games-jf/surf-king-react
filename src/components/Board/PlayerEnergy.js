import React from 'react'
import EnergyMeter from './EnergyMeter'

// Compatibility adapter: the parent already announces the resource value.
export default function PlayerEnergy({ energy, cap, density = 'full' }) {
    return <EnergyMeter energy={energy} cap={cap} density={density} decorative className="r1-player-compact-energy"/>
}
