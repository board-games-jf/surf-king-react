import React, { useState } from 'react'
import { Fab } from '../../../../src/components/Fab'
import PanelHeader from '../../../../src/components/Board/PanelHeader'
import IconOnline from '../../../../src/components/Icons/Online'
import IconPeople from '../../../../src/components/Icons/People'
import IconBot from '../../../../src/components/Icons/Bot'
import { PLAYER_BOARD_COLORS } from '../../../../src/constants/playerBoardColors'
import cardBack from '../../../../src/assets/cards/r1/cardback.webp'
import '../../../../src/pages/LocalPage/MatchSetup.css'
import './designReview.css'

const setupColors = ['--sand', '--ink', '--ocean', '--gold']
const hudColors = ['--hud-ink', '--hud-mute', '--hud-gold', '--hud-glass', '--hud-edge']
function Swatches({ names }) {
    return <div className="sk-review-grid">{names.map(name =>
        <div className="sk-review-swatch" key={name}>
            <span aria-hidden="true" style={{ background: 'var(' + name + ')' }}/>
            <code>{name}</code>
        </div>)}</div>
}

function Palette() {
    return <main className="sk-design-review">
        <h1>Existing visual foundations</h1>
        <p>Source-backed baseline, not a new theme. Swatches consume the existing CSS variables and player palette.</p>
        <section className="sk-match-setup sk-review-sample">
            <h2>Setup / tropical</h2><Swatches names={setupColors}/>
        </section>
        <section className="surf-match-r1 sk-review-sample sk-review-hud">
            <h2>Gameplay / maritime</h2><Swatches names={hudColors}/>
        </section>
        <section>
            <h2>Player identity</h2>
            <div className="sk-review-grid">{PLAYER_BOARD_COLORS.map((color, i) =>
                <div className="sk-review-swatch" key={i}>
                    <span aria-hidden="true" style={{ background: color }}/>
                    <strong>Player {i + 1}</strong><code>{color}</code>
                </div>)}</div>
        </section>
    </main>
}

function Brand() {
    return <main className="sk-design-review">
        <h1>Brand and typography baseline</h1>
        <p>The existing card-back artwork and live setup/HUD styles are the reference; no substitute logo or font.</p>
        <section className="sk-match-setup sk-review-sample">
            <header className="sk-setup-brand"><img className="sk-setup-logo" src={cardBack} alt="Surf King"/><h1>Start Match</h1></header>
            <div className="sk-setup-panel"><h2>Game Edition</h2><p>Choose your game mode.</p><small className="sk-setup-caption">Starting resources by initiative</small></div>
        </section>
        <section className="surf-match-r1 sk-review-sample sk-review-hud">
            <div className="r1-floating-hud sk-review-static-hud"><div className="r1-glass sk-review-panel">
                <strong>Gameplay text</strong><p>Round status and action guidance use the existing HUD context.</p>
            </div></div>
        </section>
    </main>
}

function Actions() {
    const [last, setLast] = useState('None')
    const [selected, setSelected] = useState(false)
    return <main className="sk-design-review">
        <h1>Existing actions and states</h1>
        <p>Real shared Fab and PanelHeader, plus the production setup and HUD CSS. Actions affect this story only.</p>
        <section><h2>Shared Fab</h2><div className="sk-review-actions">
            <Fab variant="extended" color="primary" onClick={() => setLast('Online')}><IconOnline/>Online</Fab>
            <Fab variant="extended" color="secondary" onClick={() => setLast('Bots')}><IconBot/>Bots</Fab>
            <Fab variant="extended" onClick={() => setLast('Local')}><IconPeople/>Local</Fab>
            <Fab variant="extended" disabled>Disabled</Fab>
        </div></section>
        <section className="sk-match-setup sk-review-sample"><h2>Setup selection styles</h2>
            <div className="sk-setup-counts"><button type="button" aria-pressed={!selected} onClick={() => setSelected(false)}>2</button><button type="button" aria-pressed={selected} onClick={() => setSelected(true)}>3</button><button type="button" disabled>7</button></div>
        </section>
        <section className="surf-match-r1 sk-review-sample sk-review-hud">
            <div className="r1-floating-hud sk-review-static-hud"><div className="r1-glass sk-review-panel">
                <PanelHeader title="Panel header" backLabel="Back" closeLabel="Close" onBack={() => setLast('Back')} onClose={() => setLast('Close')}/>
                <div className="sk-review-actions"><button type="button" aria-pressed={selected} onClick={() => setSelected(value => !value)}>Select</button><button type="button" disabled>Unavailable</button></div>
            </div></div>
        </section>
        <output aria-live="polite">Last action: {last}</output>
    </main>
}
export default { title: 'Legacy/Foundations', id: 'design-system-foundations', parameters: { layout: 'fullscreen' } }
export const BrandAndType = { render: () => <Brand/> }
export const ExistingPalette = { render: () => <Palette/> }
export const ActionBaseline = { render: () => <Actions/> }
