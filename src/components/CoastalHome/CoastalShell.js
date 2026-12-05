import React, { useState } from 'react'
import { Action, HeaderAction } from '../Board/CoastalPrimitives'
import { cardArt } from '../Board/r1CardArt'
import cardBack from '../../assets/cards/r1/cardback.webp'
import BeachAmbient from './BeachAmbient'
import LanguagePicker from '../Board/CoastalLanguagePicker'
import SunIcon from '@material-ui/icons/Brightness7'
import MoonIcon from '@material-ui/icons/Brightness2'
import PauseIcon from '@material-ui/icons/Pause'
import PlayIcon from '@material-ui/icons/PlayArrow'
import './CoastalDirection.css'

export function Mark() {
    return <img className="sk-next-mark" src={cardBack} alt="Surf King"/>
}
export function Seat({ color, number, children }) {
    return <div className="sk-next-seat"><span className="sk-next-seat-dot" style={{ backgroundColor: color }} aria-hidden="true"/><strong>Player {number}</strong>{children}</div>
}
// The same semantic theme root serves full screens and isolated component review.
export function CoastalSurface({ theme, locale, heroBrand = false, paused = false, review = false, children }) {
    return <div className="sk-next" lang={locale || "en"} data-theme={theme} data-beach={heroBrand ? '' : undefined} data-motion={paused ? 'paused' : 'running'} data-review-canvas={review || undefined}>{children}</div>
}

export function Shell({ children, onHome, heroBrand = false, t, locale, onLocaleChange, changingLocale = false, theme = 'light', setTheme, illustratedScenery = false }) {
    const [paused, setPaused] = useState(false)
    // Explicit local review opt-in; the approved scenery stays the default.
    const illustrated = illustratedScenery || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('scenery') === 'illustrated')
    return <CoastalSurface theme={theme} locale={locale} heroBrand={heroBrand} paused={paused}>{heroBrand && <BeachAmbient illustrated={illustrated} theme={theme} paused={paused}/>}<header className="sk-next-top">
        <Brand compact={heroBrand}/>
        <div className="sk-next-row sk-next-theme" role="group" aria-label={t("theme")}>
            <HeaderAction icon={SunIcon} label={t("light")} aria-pressed={theme === 'light'} disabled={!setTheme} onClick={() => setTheme?.('light')}/>
            <HeaderAction icon={MoonIcon} label={t("dark")} aria-pressed={theme === 'dark'} disabled={!setTheme} onClick={() => setTheme?.('dark')}/>
        </div>
        {onLocaleChange && <LanguagePicker locale={locale} onChange={onLocaleChange} disabled={changingLocale} label={t("language")}/>}
        {heroBrand && <HeaderAction compact icon={paused ? PlayIcon : PauseIcon} label={t(paused ? 'resumeScenery' : 'pause')} data-scenery-control={paused ? 'play' : 'pause'} onClick={() => setPaused(value => !value)}/>}
        {onHome && <Action tone="quiet" onClick={onHome}>{t('back')}</Action>}
    </header>{children}</CoastalSurface>
}

export function Brand({ compact = false }) {
    return <div className="sk-next-brand">
        {compact ? <span className="sk-next-brand-art">
            <img className="sk-next-brand-card sk-next-brand-card--wave" src={cardArt['Big wave']} alt="" draggable={false}/>
            <img className="sk-next-brand-card sk-next-brand-card--hang" src={cardArt['Hang loose']} alt="" draggable={false}/>
            <Mark/>
        </span> : <Mark/>}
        <span className="sk-next-header-name">Surf King</span>
    </div>
}
 
export { Action, HeaderAction, Panel } from '../Board/CoastalPrimitives'
