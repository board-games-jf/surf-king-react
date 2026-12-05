import React, { useEffect, useState } from 'react'
import { Action, Panel, Shell } from './CoastalComponents'
import { englishHomeText, homeText, initializeHomeLocale } from './homeLocale'
import OnlineJourney from './OnlineJourney'

export default function Home({ development = false, initialIdentity = null, initialLobby, onGameAction }) {
    const [destination, setDestination] = useState('')
    const [locale, setLocale] = useState('en')
    const [ready, setReady] = useState(false)
    const [changingLocale, setChangingLocale] = useState(false)
    useEffect(() => {
        let active = true
        initializeHomeLocale('en').then(() => { if (active) setReady(true) })
        return () => { active = false }
    }, [])
    async function changeLocale(next) {
        setChangingLocale(true)
        try {
            await initializeHomeLocale(next)
            setLocale(next)
        } finally { setChangingLocale(false) }
    }
    const t = ready ? homeText : englishHomeText
    const languageProps = { t, locale, onLocaleChange: changeLocale, changingLocale: !ready || changingLocale }
    if (!ready) return null
    if (destination) return <Shell {...languageProps} onHome={() => setDestination('')}><main className="sk-next-content">
        <h1>{t(destination)}</h1>
        
    </main></Shell>
    return <Shell {...languageProps} heroBrand><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">{t("eyebrow")}</p>
                <h1>{t("headlineStart")}<br/><em>{t("headlineEnd")}</em></h1>
                <p className="sk-next-lead">{t("lead")}</p>
                <OnlineJourney initialIdentity={initialIdentity} initialLobby={initialLobby} t={t} onGameAction={onGameAction}/>
                {development && <Action tone="quiet" onClick={() => setDestination('local')}>{t('local')}</Action>}
            </div>
        </section>
        {development && <section className="sk-next-home-tools" aria-label={t("devTools")}>
            {[
                ['customize', 'createSurfer', 'surferCopy'],
                ['obstacles', 'exploreOcean', 'obstacleCopy'],
                ['studio', 'behind', 'studioCopy'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{t(target)}</p><h2>{t(title)}</h2><p>{t(copy)}</p><Action tone="quiet" aria-label={t("explore", { target: t(target) })} onClick={() => setDestination(target)}>{t("exploreLabel")} <span aria-hidden="true">→</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer">
            <nav aria-label={t("legal")} className="sk-next-legal">
                <a href="/privacy/index.html" target="_blank" rel="noopener noreferrer">{t("privacy")}</a>
                <span aria-hidden="true">·</span>
                <a href="/terms/index.html" target="_blank" rel="noopener noreferrer">{t("terms")}</a>
            </nav>
        </footer>
    </main></Shell>
}
