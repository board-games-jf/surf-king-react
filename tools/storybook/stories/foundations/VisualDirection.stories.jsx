import React from 'react'
import { PLAYER_BOARD_COLORS } from '../../../../src/constants/playerBoardColors'
import { Mark, Panel, Seat, Shell } from '../../preview/CoastalComponents'
const colors = [
    ['Canvas', '--sk-next-canvas'], ['Surface', '--sk-next-surface'],
    ['Raised surface', '--sk-next-raised'], ['Text', '--sk-next-text'],
    ['Muted text', '--sk-next-muted'], ['Primary action', '--sk-next-action'],
    ['Focus', '--sk-next-focus'], ['Danger', '--sk-next-danger'], ['Sun', '--sk-next-sun'], ['Coral', '--sk-next-coral'],
]
function Foundations() {
    return <Shell><main className="sk-next-content">
        <p className="sk-next-eyebrow">01 / Visual direction</p>
        <h1>Surf King — Visual direction</h1>
        <p className="sk-next-lead">A calm, contemporary surf experience. Soft white and sand surfaces, clean typography, ocean-blue actions and carefully placed tropical accents let the original artwork breathe. Dark mode follows the same rhythm.</p>
        <Panel className="sk-next-brand-reference"><Mark/><div><h2>Original brand, shared visual language</h2><p>The crown supplies a restrained sunny accent; ocean blue and turquoise guide interaction. The original artwork retains its richness, while the surrounding interface stays calm and clear.</p></div></Panel>
        <Panel><h2>Semantic colors</h2><div className="sk-next-grid">{colors.map(([label, variable]) =>
            <div className="sk-next-swatch" key={variable}><span style={{ background: 'var(' + variable + ')' }}/><strong>{label}</strong><small>{variable}</small></div>)}</div></Panel>
        <Panel><h2>Player colors · unchanged</h2><div className="sk-next-grid">{PLAYER_BOARD_COLORS.map((color, i) =>
            <Seat key={color} number={i + 1} color={color}><small>{color}</small></Seat>)}</div></Panel>
        <Panel><h2>Type, spacing and shape</h2><div className="sk-next-type-example"><p className="sk-next-eyebrow">Round 02 / Competition</p><h1>Make your move.</h1><h2>Your turn</h2><p>Choose an action and inspect the board.</p><small>Waiting for the next player</small></div>
            <div className="sk-next-spacing">{[4, 8, 12, 16, 24, 32, 48].map(n => <div key={n}><span style={{ width: n, height: n }}/><small>{n}px</small></div>)}</div></Panel>
    </main></Shell>
}

export default { title: 'Foundations/Visual direction' }
export const VisualDirection = { name: 'Visual direction', render: () => <Foundations/> }
