import React, { useContext } from 'react'
import intl from 'react-intl-universal'
import { useNavigate } from 'react-router-dom'
import HomeFrame from '../../components/CoastalHome/HomeFrame'
import { AppPreferencesContext } from '../../appPreferences'
import { isLocalDevelopment } from '../../localDevelopment'

export const homeText = (key, values) => intl.get('ui.home.' + key, values)

export default function HomePage({ children, development = isLocalDevelopment() }) {
    const preferences = useContext(AppPreferencesContext)
    const navigate = useNavigate()
    const destinations = { local: '/local', customize: '/customize', obstacles: '/obstacles', studio: '/animations' }
    return <HomeFrame t={homeText} development={development} theme={preferences?.theme || 'light'}
        setTheme={preferences?.setTheme} locale={preferences?.locale || 'en'}
        onLocaleChange={preferences?.changeLocale} changingLocale={preferences?.changing}
        privacyHref="/privacy" termsHref="/terms"
        onDestination={target => { if (development && destinations[target]) navigate(destinations[target]) }}>
        {typeof children === 'function' ? children(homeText) : children}
    </HomeFrame>
}
