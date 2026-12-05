import React from 'react'
import './CoastalTheme.css'
import './CoastalPrimitives.css'

export const localeOptions = [['en', 'English'], ['pt-PT', 'Português (Portugal)'], ['pt-BR', 'Português (Brasil)'], ['fr', 'Français'], ['es', 'Español']]
import Chevron from '../Icons/Chevron'

// Compact regional markers, with full language names in the native select.
// SVG keeps flags visible even on systems without flag emoji fonts.
function LocaleFlag({ locale }) {
    return <svg className="sk-next-language-flag" viewBox="0 0 30 20" width="27" height="18" aria-hidden="true" focusable="false">
        {locale === 'en' && <>
            <path fill="#173763" d="M0 0H30V20H0Z"/>
            <path stroke="#fff" strokeWidth="5" d="M-1 0L31 20M31 0L-1 20"/>
            <path stroke="#d3273e" strokeWidth="2" d="M-1 0L31 20M31 0L-1 20"/>
            <path stroke="#fff" strokeWidth="7" d="M15 0V20M0 10H30"/>
            <path stroke="#d3273e" strokeWidth="4" d="M15 0V20M0 10H30"/>
        </>}
        {locale === 'pt-PT' && <>
            <path fill="#da292f" d="M0 0H30V20H0Z"/>
            <path fill="#007c42" d="M0 0H12V20H0Z"/>
            <circle cx="12" cy="10" r="4.3" fill="none" stroke="#f8d34b" strokeWidth="1.6"/>
            <path fill="#fff" stroke="#cf2934" strokeWidth="1" d="M10 7H14V11Q12 14 10 11Z"/>
            <path stroke="#2455a1" strokeWidth=".8" d="M11 9H13M12 8V11"/>
        </>}
        {locale === 'pt-BR' && <>
            <path fill="#159447" d="M0 0H30V20H0Z"/>
            <path fill="#ffdb4a" d="M15 2.5L27 10L15 17.5L3 10Z"/>
            <circle fill="#254589" cx="15" cy="10" r="4.7"/>
            <path d="M10.5 9Q15 7.5 19 11.5" stroke="#fff" strokeWidth="1.1" fill="none"/>
        </>}
        {locale === 'fr' && <>
            <path fill="#21458c" d="M0 0H10V20H0Z"/>
            <path fill="#fff" d="M10 0H20V20H10Z"/>
            <path fill="#e33d46" d="M20 0H30V20H20Z"/>
        </>}
        {locale === 'es' && <>
            <path fill="#c92a37" d="M0 0H30V20H0Z"/>
            <path fill="#ffc946" d="M0 5H30V15H0Z"/>
            <path fill="#b62937" d="M8 7H12V11L10 13L8 11Z"/>
            <path fill="#fff2b0" d="M9 8H11V10H9Z"/>
        </>}
    </svg>
}

export default function LanguagePicker({ locale, onChange, disabled, label }) {
    const current = localeOptions.find(([code]) => code === locale) || localeOptions[0]
    return <label className="sk-next-language" title={current[1]}>
        <span className="sk-next-language-display" aria-hidden="true">
            <LocaleFlag locale={current[0]}/>
            <Chevron className="sk-next-language-chevron"/>
        </span>
        <select aria-label={label} value={current[0]} disabled={disabled} onChange={event => onChange(event.target.value)}>
            {localeOptions.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
        </select>
    </label>
}
