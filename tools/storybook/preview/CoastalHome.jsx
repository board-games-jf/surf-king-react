import React, { useEffect, useState } from 'react'
import { Shell } from './CoastalComponents'
import HomeFrame from '../../../src/components/CoastalHome/HomeFrame'
import { useReviewTheme } from './ReviewTheme'
import { englishHomeText, homeText, initializeHomeLocale } from './homeLocale'
import OnlineJourney from './OnlineJourney'

export default function Home({ development = false, initialIdentity = null, initialLobby, onGameAction, illustratedScenery = false }) {
    const [destination, setDestination] = useState('')
    const [theme, setTheme] = useReviewTheme()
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
    return <HomeFrame {...languageProps} illustratedScenery={illustratedScenery} theme={theme} setTheme={setTheme} development={development} onDestination={setDestination}>
        <OnlineJourney initialIdentity={initialIdentity} initialLobby={initialLobby} t={t} onGameAction={onGameAction}/>
    </HomeFrame>
}
