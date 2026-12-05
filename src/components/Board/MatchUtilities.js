import React, { createContext, useContext, useId, useRef, useState } from 'react'
import intl from 'react-intl-universal'
import CloseButton from './CloseButton'
import { editionEnergyCap } from '../../game/editionPresentation'

export const MatchPreferencesContext = createContext(null)
export const MatchLeaveContext = createContext(null)

const defaults = {
    "settings": "Settings",
    "rules": "Rules",
    "utilities": "Match utilities",
    "close": "Close match utility",
    "appearance": "Appearance",
    "light": "Light",
    "dark": "Dark",
    "language": "Language",
    "leave": "Leave match",
    "classic": "Classic",
    "fixed": "Fixed Board",
    "dynamic": "Dynamic Board",
    "goal": "Objective",
    "beach": "Reach the beach to win.",
    "dominion": "Reach the beach or be the last surfer standing.",
    "turn": "Turn",
    "classicTurn": "Use available cards, Drop In and movement according to the current phase. The highlighted hexes show legal destinations.",
    "r1Turn": "Use an available card or attack before movement. Attacks unlock in round 2. Special cards may change the sequence; the surfboard shows available actions.",
    "energy": "Energy",
    "energyCap": "Maximum energy: {cap}.",
    "recover": "If fallen, recover with 1 energy or use an eligible recovery card.",
    "cards": "Cards",
    "cardsCopy": "Open your hand to inspect each card’s effects and available targets.",
    "quick": "Quick reference",
    "noPrefs": "No match preferences available."
}
const t = (key, values) => intl.get('ui.match.' + key, values).d(
    Object.entries(values || {}).reduce((message, [name, value]) => message.replace('{' + name + '}', value), defaults[key])
)
const tools = ['settings', 'rules']

function UtilityIcon({ kind }) {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {kind === 'rules' ? <><path d="M12 5c-3-3-7-3-10-2v16c4-1 7-1 10 2 3-3 6-3 10-2V3c-3-1-7-1-10 2zM12 5v16"/><path d="M5 7h3m-3 4h3m8-4h3m-3 4h3"/></> :
            <><path d="m9 2-.7 3-2 .9L3.5 5 1 9.5l2.5 2v1L1 15l2.5 4.5 2.8-1 2 .9L9 22h6l.7-2.6 2-.9 2.8 1 2.5-4.5-2.5-2.5v-1L23 9.5 20.5 5l-2.8.9-2-.9L15 2z" transform="translate(1 1) scale(.91)"/><circle cx="12" cy="12" r="3.3"/></>}
    </svg>
}

// A concise reference to implemented mechanics, not a second legality engine.
function RulesReference({ G }) {
    const r1 = G?.ruleset === 'R1'
    const edition = !r1 ? 'classic' : G.boardSize ? 'dynamic' : 'fixed'
    return <div className="sk-match-rules">
        <p className="sk-match-rule-edition">{t(edition)} · {t('quick')}</p>
        <dl>
            <dt>{t('goal')}</dt><dd>{t(r1 && G.format === 'Dominion' ? 'dominion' : 'beach')}</dd>
            <dt>{t('turn')}</dt><dd>{t(r1 ? 'r1Turn' : 'classicTurn')}</dd>
            <dt>{t('energy')}</dt><dd>{t('energyCap', {cap: editionEnergyCap(G || {})})}{r1 && <> {t('recover')}</>}</dd>
            <dt>{t('cards')}</dt><dd>{t('cardsCopy')}</dd>
        </dl>
    </div>
}

export default function MatchUtilities({ G, hidden = false }) {
    const preferences = useContext(MatchPreferencesContext)
    const onLeave = useContext(MatchLeaveContext)
    const [open, setOpen] = useState(null)
    const panelId = useId()
    const active = useRef(null)
    const close = () => { setOpen(null); active.current?.focus() }
    return <div hidden={hidden} className="sk-roster-utilities" onKeyDown={event => {
        if (event.key === 'Escape' && open) { event.stopPropagation(); close() }
    }}>
        <div className="sk-roster-utility-row" role="group" aria-label={t('utilities')}>
            {tools.map(kind => <button key={kind} type="button" className="sk-roster-utility" title={t(kind)}
                aria-label={t(kind)} aria-expanded={open === kind} aria-controls={open === kind ? panelId : undefined}
                onClick={event => { active.current = event.currentTarget; setOpen(value => value === kind ? null : kind) }}>
                <UtilityIcon kind={kind}/>
            </button>)}
        </div>
        {open && <section id={panelId} className="sk-roster-utility-panel" aria-label={t(open)}>
            <header><strong>{t(open)}</strong><CloseButton label={t('close')} onClick={close}/></header>
            {open === 'settings' && <div className="sk-match-preferences">
                {preferences?.setTheme && <div className="sk-match-preference-row">
                    <span>{t('appearance')}</span>
                    <div className="sk-roster-utility-options" role="group" aria-label={t('appearance')}>
                        {['light','dark'].map(theme => <button key={theme} type="button" aria-pressed={preferences.theme === theme} onClick={() => preferences.setTheme(theme)}>{t(theme)}</button>)}
                    </div>
                </div>}
                {preferences?.languagePicker && <div className="sk-match-preference-row"><span>{t('language')}</span>{preferences.languagePicker(t('language'))}</div>}
                {onLeave && <button className="sk-match-leave" type="button" onClick={onLeave}>{t('leave')}</button>}
                {!preferences && !onLeave && <p>{t('noPrefs')}</p>}
            </div>}
            {open === 'rules' && <RulesReference G={G}/>}
        </section>}
    </div>
}
