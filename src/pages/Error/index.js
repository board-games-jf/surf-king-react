import React, { useContext } from 'react'
import intl from 'react-intl-universal'
import { useNavigate } from 'react-router-dom'
import { AppPreferencesContext } from '../../appPreferences'
import { Shell } from '../../components/CoastalHome/CoastalShell'
import { Action, Notice, Panel } from '../../components/Board/CoastalPrimitives'
import { homeText } from '../HomePage'
import './ErrorPage.css'

export default function ErrorPage({ children }) {
    const preferences = useContext(AppPreferencesContext)
    const navigate = useNavigate()
    return <Shell t={homeText} theme={preferences?.theme || 'light'} setTheme={preferences?.setTheme}
        locale={preferences?.locale || 'en'} onLocaleChange={preferences?.changeLocale} changingLocale={preferences?.changing}>
        <main className="sk-next-content sk-error-page">
            <Panel>
                <h1>{intl.get(children ? 'error.oops' : 'error.not_found')}</h1>
                <Notice as="div">{children || intl.get('error.not_found_description')}</Notice>
                <Action onClick={() => navigate('/', { replace: true })}>{homeText('back')}</Action>
            </Panel>
        </main>
    </Shell>
}
