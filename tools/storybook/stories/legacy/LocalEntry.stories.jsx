import React, { useEffect, useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import intl from 'react-intl-universal'
import HomePage from '../../../../src/pages/HomePage'
import MatchSetup from '../../../../src/pages/LocalPage/MatchSetup'
import { Fab } from '../../../../src/components/Fab'
import english from '../../../../public/locales/en.json'
import '../../../../src/App.css'
import './designReview.css'

function HomeBaseline() {
    const [ready, setReady] = useState(false)
    const [error, setError] = useState(false)
    const [target, setTarget] = useState('')
    useEffect(() => {
        let active = true
        intl.init({ currentLocale: 'en', locales: { en: english } }).then(() => {
            if (active) setReady(true)
        }).catch(() => { if (active) setError(true) })
        return () => { active = false }
    }, [])
    if (error) return <p role="alert">Could not initialize the bundled locale.</p>
    if (!ready) return <p role="status">Loading locale…</p>
    return <MemoryRouter>
        <div className="App" onClickCapture={event => {
            const link = event.target.closest('a')
            if (!link) return
            event.preventDefault()
            setTarget(link.getAttribute('href'))
        }}>
            <HomePage/>
        </div>
        <output className="sk-review-status">Story navigation only{target ? ': ' + target : ' — select a link to inspect its destination.'}</output>
    </MemoryRouter>
}

function SetupBaseline({ initialSetup }) {
    const [submitted, setSubmitted] = useState(null)
    if (submitted) return <main className="sk-design-review">
        <h1>Selected match configuration</h1>
        <p>Actual MatchSetup output. No match or network request was created.</p>
        <output>{JSON.stringify(submitted)}</output>
        <Fab variant="extended" onClick={() => setSubmitted(null)}>Reset setup</Fab>
    </main>
    return <MatchSetup initialSetup={initialSetup} onPlay={setSubmitted}/>
}

export default { title: 'Legacy/Local entry', id: 'screens-local-entry', parameters: { layout: 'fullscreen' } }
export const Home = { render: () => <HomeBaseline/> }
export const DynamicSetup = { render: () => <SetupBaseline/> }
export const FixedSetup = { render: () => <SetupBaseline initialSetup={{ ruleset: 'R1', numPlayers: 4 }}/> }
export const ClassicSetup = { render: () => <SetupBaseline initialSetup={{ ruleset: 'legacy', numPlayers: 4 }}/> }
export const DraftSetup = { render: () => <SetupBaseline initialSetup={{ ruleset: 'adaptive', numPlayers: 7, positions: 'draft' }}/> }
