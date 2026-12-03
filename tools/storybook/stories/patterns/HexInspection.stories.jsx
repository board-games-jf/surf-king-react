import React from 'react'
import HexInspectorPreview from '../../preview/HexInspectorPreview'

export default {
    title: 'Patterns/Hex inspection', id: 'current-hex-inspection',
    component: HexInspectorPreview,
    render: ({ edition, scenario, ...args }) => <HexInspectorPreview key={edition + ':' + scenario} edition={edition} scenario={scenario} {...args}/>,
    args: { edition: 'dynamic', scenario: 'move', theme: 'light' },
    argTypes: {
        theme: { control: 'inline-radio', options: ['light', 'dark'] },
        edition: { control: false },
        scenario: { control: false },
    },
    parameters: { docs: { description: { component:
        'Real shared HexInspector, real edition-specific availability queries and real adaptive placement. Curated public positions are review fixtures, not legal match checkpoints. Selecting an option is read-only; confirming records the option key without dispatching a move. See Gameplay/Match for actual map interaction in 2D and 3D.' } } },
}

export const DynamicMove = { name: 'Dynamic / free movement' }
export const DynamicHazard = { name: 'Dynamic / hazardous movement', args: { scenario: 'hazard', theme: 'dark' } }
export const FixedMixed = { name: 'Fixed / move or Drop In', args: { edition: 'fixed', scenario: 'mixed' } }
export const FixedFull = { name: 'Fixed / full hex', args: { edition: 'fixed', scenario: 'full', theme: 'dark' } }
export const DynamicProtected = { name: 'Dynamic / protected opponent', args: { scenario: 'protected' } }
export const ClassicMove = { name: 'Classic / movement', args: { edition: 'classic', theme: 'dark' } }
export const ClassicStone = { name: 'Classic / blocking Stone', args: { edition: 'classic', scenario: 'blocked' } }
export const ClassicAttack = { name: 'Classic / fixed dice', args: { edition: 'classic', scenario: 'attack', theme: 'dark' } }
