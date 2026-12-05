import React, { useState } from 'react'
import { cardArt } from '../../../src/components/Board/r1CardArt'
import cardBack from '../../../src/assets/cards/r1/cardback.webp'
import BeachAmbient from './BeachAmbient'
import { useReviewTheme } from './ReviewTheme'
import LanguagePicker from './LanguagePicker'
import { englishHomeText } from './homeLocale'
import SunIcon from '@material-ui/icons/Brightness7'
import MoonIcon from '@material-ui/icons/Brightness2'
import PauseIcon from '@material-ui/icons/Pause'
import PlayIcon from '@material-ui/icons/PlayArrow'
import './coastalDirection.css'

export function Mark() {
    return <img className="sk-next-mark" src={cardBack} alt="Surf King"/>
}
export function Action({ tone = 'primary', children, className = '', ...props }) {
    return <button type="button" className={['sk-next-action', 'sk-next-action--' + tone, className].filter(Boolean).join(' ')} {...props}>{children}</button>
}
export function HeaderAction({ icon: Icon, label, compact = false, ...props }) {
    return <Action tone="secondary" className={'sk-next-header-action' + (compact ? ' sk-next-header-action--icon' : '')} aria-label={label} title={label} {...props}>
        <Icon aria-hidden="true" focusable="false" className="sk-next-header-icon"/>
        {!compact && <span className="sk-next-header-label">{label}</span>}
    </Action>
}
export function Panel({ children, className = '' }) {
    return <section className={'sk-next-panel ' + className}>{children}</section>
}
export function Seat({ color, number, children }) {
    return <div className="sk-next-seat"><span className="sk-next-seat-dot" style={{ backgroundColor: color }} aria-hidden="true"/><strong>Player {number}</strong>{children}</div>
}
// The same semantic theme root serves full screens and isolated component review.
function CoastalSurface({ theme, locale, heroBrand = false, paused = false, review = false, children }) {
    return <div className="sk-next" lang={locale || "en"} data-theme={theme} data-beach={heroBrand ? '' : undefined} data-motion={paused ? 'paused' : 'running'} data-review-canvas={review || undefined}>{children}</div>
}

export function ReviewCanvas({ children }) {
    const [theme] = useReviewTheme()
    return <CoastalSurface theme={theme} review><main className="sk-next-content">{children}</main></CoastalSurface>
}

export function Shell({ children, onHome, heroBrand = false, t = englishHomeText, locale, onLocaleChange, changingLocale = false }) {
    const [theme, setTheme] = useReviewTheme()
    const [paused, setPaused] = useState(false)
    return <CoastalSurface theme={theme} locale={locale} heroBrand={heroBrand} paused={paused}>{heroBrand && <BeachAmbient/>}<header className="sk-next-top">
        <Brand compact={heroBrand}/>
        <div className="sk-next-row sk-next-theme" role="group" aria-label={t("theme")}>
            <HeaderAction icon={SunIcon} label={t("light")} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}/>
            <HeaderAction icon={MoonIcon} label={t("dark")} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}/>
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
