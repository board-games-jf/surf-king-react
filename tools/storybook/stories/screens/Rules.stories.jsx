import React, {useEffect,useState} from 'react'
import { useReviewTheme,useReviewMode } from '../../preview/ReviewTheme'
import { initializeHomeLocale } from '../../preview/homeLocale'
import { RulesPageContent, rulesReferenceState } from '../../../../src/components/Board/MatchUtilities'
import '../../../../src/components/Board/CoastalTheme.css'

function Review({locale,format}) {
    const [theme] = useReviewTheme()
    const {edition} = useReviewMode()
    const [ready,setReady] = useState(false)
    useEffect(()=>{let alive=true;initializeHomeLocale(locale).then(()=>{if(alive)setReady(true)});return ()=>{alive=false}},[locale])
    return <div className="sk-next-match" data-theme={theme} lang={locale}>{ready && <RulesPageContent G={rulesReferenceState(edition,format)}/>}</div>
}
export default {title:'Screens/Rules',id:'current-rules-page',component:Review,args:{locale:'en',format:'Race'},argTypes:{locale:{control:'select',options:['en','pt-PT','pt-BR','fr','es']},format:{control:'select',options:['Race','Dominion']}}}
export const FullPage = {name:'Full page'}
