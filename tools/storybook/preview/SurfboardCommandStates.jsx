import React from 'react'
import { useReviewMode } from './ReviewTheme'
import ReviewApplicability from './ReviewApplicability'
import CoastalGameSurface from './CoastalGameSurface'
import TurnDockPreview from './TurnDockPreview'

const states = [
    ['normal', 'Normal'],
    ['hover', 'Hover'],
    ['pressed', 'Pressed'],
    ['disabled', 'Disabled'],
    ['focus', 'Keyboard focus'],
]

// Static specimens use real HUD controls and their shared CSS. Inert
// prevents moves and transient pointer/focus states. The fieldset supplies
// native disabled semantics, without altering the underlying game fixture.
function Specimen({ edition, state, recovery = false }) {
    return <fieldset className="sk-command-state-specimen" disabled={state === 'disabled'}
        ref={node => { if (node) node.inert = true }} data-command-review-state={state}>
        <TurnDockPreview isolated edition={edition} energy={recovery ? 0 : 4}
            cardCount={recovery ? 5 : 2} recovery={recovery} postMovement={!recovery}
            commandState="ready" initialHandOpen={false}/>
    </fieldset>
}

export default function SurfboardCommandStates() {
    const { edition } = useReviewMode()
    return <ReviewApplicability editions={['dynamic', 'fixed']}>
        <CoastalGameSurface>
            <main className="sk-command-state-gallery" aria-label="Surfboard command states">
                <header>
                    <h1>Command states</h1>
                    <p>Compare the real HUD in each visual state. These static specimens are not playable turn states.</p>
                </header>
                <div className="sk-command-state-column-labels" aria-hidden="true"><span>State</span><span>Cards · Dice · Attack · End turn</span><span>Recovery</span></div>
                {states.map(([state, label]) => <section key={state} className="sk-command-state-row" data-gallery-state={state}>
                    <h2>{label}</h2>
                    <Specimen edition={edition} state={state}/>
                    <Specimen edition={edition} state={state} recovery/>
                </section>)}
                <p>Use the theme and viewport toolbar for comparison. Open the interactive command stories to test real keyboard and pointer interactions or persistent selection.</p>
            </main>
        </CoastalGameSurface>
    </ReviewApplicability>
}
