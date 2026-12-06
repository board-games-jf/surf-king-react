import React from 'react'
import SunIcon from '@material-ui/icons/Brightness7'

// One decorative icon vocabulary for the shared screen and match theme selectors.
export function LightThemeIcon(props) {
    return <SunIcon {...props} aria-hidden="true" focusable="false" data-theme-icon="light"/>
}

export function SunsetThemeIcon(props) {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" {...props}
        aria-hidden="true" focusable="false" data-theme-icon="sunset">
        <path d="M3 16h18M6 20h12M7 16a5 5 0 0 1 10 0M12 3v3M4.6 8.6l2 2M19.4 8.6l-2 2M2 13h2M20 13h2"/>
        <path d="m9.5 8.5 2.5 2.5 2.5-2.5"/>
    </svg>
}
