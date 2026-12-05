import React, { useState } from 'react'
import { initializeHomeLocale } from './homeLocale'
import { useReviewTheme } from './ReviewTheme'
import './coastalDirection.css'
import CoastalMatchSurface from '../../../src/components/Board/CoastalMatchSurface'

// Storybook owns only the preference adapter, never a second match surface.
export default function CoastalGameSurface({ children }) {
    const [theme, setTheme] = useReviewTheme()
    const [locale, setLocale] = useState('en')
    const [changing, setChanging] = useState(false)
    async function changeLocale(next) {
        setChanging(true)
        try {
            await initializeHomeLocale(next)
            setLocale(next)
        } finally { setChanging(false) }
    }
    const rulesPageHref = ({edition,theme,lang,format}) =>
        './?path=/story/current-rules-page--full-page&globals=surfKingMode:'+edition+';surfKingTheme:'+theme+'&args=locale:'+lang+';format:'+format
    return <CoastalMatchSurface theme={theme} setTheme={setTheme} locale={locale}
        changeLocale={changeLocale} changing={changing} rulesPageHref={rulesPageHref}>{children}</CoastalMatchSurface>
}
