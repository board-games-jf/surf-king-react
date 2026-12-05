import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import intl from 'react-intl-universal'
import { RulesPageContent, rulesReferenceState } from '../../components/Board/MatchUtilities'
import '../../components/Board/CoastalTheme.css'
import '../../components/Board/R1Hud.css'

// A reference route, independent of any game client or private match state.
const localeFiles = {en:'en','pt-PT':'ptPT','pt-BR':'ptBR',fr:'fr',es:'es'}
export default function RulesPage() {
    const [params] = useSearchParams()
    const requested = params.get('lang')
    const locale = Object.prototype.hasOwnProperty.call(localeFiles,requested) ? requested : 'en'
    const [ready,setReady] = useState(false)
    useEffect(() => {
        let alive = true
        fetch((process.env.PUBLIC_URL || '')+'/locales/'+localeFiles[locale]+'.json')
            .then(response => {if(!response.ok) throw new Error('Locale unavailable');return response.json()})
            .then(messages => alive && intl.init({currentLocale:locale,locales:{[locale]:messages}}))
            .catch(()=>{}) // Existing application locale remains the fallback.
            .finally(()=>{if(alive)setReady(true)})
        return ()=>{alive=false}
    },[locale])
    return <div className="sk-next-match" data-theme={params.get('theme')==='dark'?'dark':'light'} lang={locale}>
        {ready && <RulesPageContent G={rulesReferenceState(params.get('edition'),params.get('format'))}/>}
    </div>
}
