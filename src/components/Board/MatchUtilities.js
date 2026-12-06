import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import intl from 'react-intl-universal'
import CloseButton from './CloseButton'
import { editionEnergyCap } from '../../game/editionPresentation'
import { r1Inventory, DYNAMIC_DECK_VERSION } from '../../game/r1/SurfKingR1'
import { createDeck } from '../../game/SurfKingGame'
import { describeR1Card } from './r1CardDescriptions'
import { describeClassicCard } from './classicCardDescriptions'
import { resolveCardTone, freeActionCard } from './r1CardArt'
import R1Card from './R1Card'
import DiceFace from './DiceFace'
import './RulesReference.css'
import { FeedbackIcon, VisualFact, VisualDetails, VisualCardExplanation, visualText } from './r1FeedbackVisuals'
import { DROP_IN_RANGE, DROP_IN_MIN_ENERGY, DROP_IN_MAX_DICE, MAX_HAND } from '../../game/r1/SurfKingR1'

export const MatchPreferencesContext = createContext(null)
export const MatchLeaveContext = createContext(null)
// Optional session-owned presentation, never a command or authority boundary.
export const MatchChromeContext = createContext(null)

const defaults = {
    "settings": "Settings",
    "openRulesPage": "Open full rules ↗",
    "rulesNewTab": "Open full rules in a new tab",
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
    "noPrefs": "No match preferences available.",
    "conquest": "When a rival falls after Drop In, you may be offered a position swap. Accepting uses your normal movement. Direct attack cards in R1 cannot reduce a rival below 1 energy.",
    "learn": "How to play",
    "catalog": "Card library",
    "intro": "You control one surfer. Move across the sea toward the beach while managing energy, avoiding hazards and competing with other surfers.",
    "setup": "Before your first turn",
    "setupCopy": "Your portrait identifies your surfer. The lightning number is your energy; the card number is your hand size. Players act in the round order shown in the HUD.",
    "roundOne": "In round 1, attacks are locked. From round 2 onward you draw a card at the start of your turn. Your hand holds up to five cards.",
    "cardStep": "Choose a card (optional)",
    "cardStepCopy": "Open the cards button on the surfboard. Inspect an effect, then choose a legal target if required. Normally you may play one card per turn. You can also skip this step.",
    "attackStep": "Attack with Drop In (optional)",
    "r1Attack": "From round 2, with at least 2 energy, choose an unprotected standing rival within 2 hexes. Roll one or two dice, keeping at least one energy safe. The defender rolls up to two dice.",
    "diceExample": "Compare highest dice first: each losing matched die costs 1 energy; ties favor the defender. Example: attack 6, 2 vs defense 4, 3 — each surfer loses 1 energy.",
    "classicAttack": "When Drop In is available, choose a legal rival. Both roll dice according to their energy; compare the highest dice first. Each losing matched die costs 1 energy, and ties favor defense.",
    "moveStep": "Move toward the beach",
    "r1Move": "Select a highlighted neighboring hex and confirm the movement. Hazards can reduce energy or redirect you; islands can restore energy. A normal move ends your turn. Some cards and conquest choices change this sequence.",
    "classicMove": "Follow the available movement step and choose a highlighted destination. Movement can cost energy; obstacles may block or change your route. The next player follows after the turn ends.",
    "fallen": "If your energy reaches zero, you fall. Recover before continuing.",
    "r1Recover": "On your recovery turn, choose free recovery (+1) or an eligible Lifeguard float (+3).",
    "catalogIntro": "Every card type in this edition’s deck. Select a miniature to read its effect. This library never plays a card or reveals anyone’s hand.",
    "attack": "Attack",
    "obstacle": "Obstacles",
    "protection": "Protection",
    "recovery": "Recovery",
    "move": "Movement",
    "jump": "Jump and exchange",
    "other": "Other cards",
    "copies": "Copies in the deck: {count}",
    "backCards": "Back to cards",
    "selectCard": "Select a card to inspect"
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

// Public deck definition only: never inspect live deck order or private hands.
export function rulesCardInventory(G) {
    if (G?.ruleset === 'R1') return r1Inventory(G).map(([card,count]) => ({name:card.Name,count}))
    const counts = new Map()
    for (const card of createDeck(() => .5)) counts.set(card.Name,(counts.get(card.Name) || 0) + 1)
    return Array.from(counts,([name,count]) => ({name,count}))
}
const families = ['attack','obstacle','protection','recovery','move','jump','other']
export function RulesReference({ G }) {
    const r1 = G?.ruleset === 'R1'
    const edition = !r1 ? 'classic' : G.boardSize ? 'dynamic' : 'fixed'
    const [page,setPage] = useState('learn')
    const [selected,setSelected] = useState(null)
    const inventory = React.useMemo(() => rulesCardInventory(G),[G])
    const card = inventory.find(entry => entry.name === selected)
    const detail = useRef(null)
    const lastCard = useRef(null)
    const select = (name,event) => {lastCard.current=event.currentTarget;setSelected(name)}
    React.useEffect(() => {if (selected) detail.current?.focus()},[selected])
    const back = () => {setSelected(null);requestAnimationFrame(() => lastCard.current?.focus())}
    const tone = name => resolveCardTone(name) || 'other'
    const steps = [
        ['cards','cardStep','cardStepCopy'],
        ['dropIn','attackStep',r1 ? 'r1Attack' : 'classicAttack'],
        ['move','moveStep',r1 ? 'r1Move' : 'classicMove']
    ]
    return <div className="sk-match-rules">
        <p className="sk-match-rule-edition">{t(edition)}</p>
        <div className="sk-rules-navigation" role="group" aria-label={t('rules')}>
            {['learn','catalog'].map(key => <button key={key} type="button" aria-pressed={page===key} onClick={() => {setPage(key);setSelected(null)}}>{t(key)}</button>)}
        </div>
        {page === 'learn' ? <div className="sk-rules-guide">
            <section className="sk-rule-section"><h3>{t('goal')}</h3>
                <p className="sk-rule-objective">{t(r1 && G.format === 'Dominion' ? 'dominion' : 'beach')}</p>
                <p>{t('intro')}</p>
            </section>
            <section className="sk-rule-section"><h3>{t('setup')}</h3>
                <div className="sk-rule-hud-key"><VisualFact kind="energy" label="hudEnergy"/><VisualFact kind="cards" label="hudHand"/><VisualFact kind="clock" label="hudOrder"/></div>
                {r1 && <p>{visualText('drawRule',{n:MAX_HAND})}</p>}
                <VisualDetails><p>{t('setupCopy')}</p></VisualDetails>
            </section>
            <section className="sk-rule-section"><h3>{t('turn')}</h3><ol className="sk-rule-steps">{steps.map(([icon,title,copy],i) => <li key={title}>
                <span className="sk-rule-step-icon"><FeedbackIcon kind={icon}/></span><div className="sk-rule-step-body"><strong>{i+1}. {t(title)}</strong>
                {i===1 && r1 ? <>
                    <p className="sk-rule-inline"><FeedbackIcon kind="clock"/>{visualText('attackWhen',{n:DROP_IN_MIN_ENERGY})}</p>
                    <p className="sk-rule-inline"><FeedbackIcon kind="range"/>{visualText('attackWho',{n:DROP_IN_RANGE})}</p>
                    <p className="sk-rule-inline"><FeedbackIcon kind="dice"/>{visualText('attackRoll',{n:DROP_IN_MAX_DICE})}</p>
                    <div className="sk-rule-dice-example" aria-label={visualText('diceExample')}>
                        <h4>{visualText('diceExample')}</h4><p>{visualText('compare')}</p>
                        <table className="sk-rule-dice-pairs"><thead><tr><th scope="col">{visualText('attacker')}</th><th scope="col">{visualText('defender')}</th><th scope="col">{t('energy')}</th></tr></thead>
                        <tbody>{[[6,4],[2,3]].map(([attack,defense],index)=><tr key={index} data-dice-pair={index+1}>
                            <td><span className="sk-example-dice" aria-label={String(attack)}><DiceFace value={attack} lost={attack<=defense}/></span></td>
                            <td><span className="sk-example-dice" aria-label={String(defense)}><DiceFace value={defense} lost={attack>defense}/></span></td>
                            <td><VisualFact kind="energy" tone="bad">{visualText('pairLoss',{side:visualText(attack>defense?'defender':'attacker')})}</VisualFact></td>
                        </tr>)}</tbody></table>
                        <p className="sk-rule-result">{visualText('totalLoss')}</p><p className="sk-rule-inline"><FeedbackIcon kind="shield"/>{visualText('tie')}</p>
                    </div>
                    <VisualDetails><p>{t('conquest')}</p></VisualDetails>
                </> : <p>{t(copy)}</p>}
                </div></li>)}</ol></section>
            <section className="sk-rule-section"><h3>{t('energy')}</h3>
                <p>{t('energyCap',{cap:editionEnergyCap(G||{})})} {visualText('zeroFall')}</p>
                {r1 && <><p>{visualText('recoverChoice')}</p><div className="sk-rule-recovery">
                    <div><R1Card name={freeActionCard} variant="compact" aria-label={visualText('free')}/><VisualFact kind="energy" tone="good">+1</VisualFact><strong>{visualText('free')}</strong></div>
                    <span>{visualText('or')}</span>
                    <div><R1Card name="Lifeguard float" variant="compact"/><VisualFact kind="energy" tone="good">+3</VisualFact><strong>Lifeguard float</strong><small>{visualText('ifInHand')}</small></div>
                </div></>}
            </section>
        </div> : <div className="sk-rules-library">
            <p>{t('catalogIntro')}</p>
            {card && <section className="sk-rules-card-detail" tabIndex={-1} ref={detail} aria-label={card.name}>
                <R1Card name={card.name}/>
                <div className="sk-rules-card-info"><h3>{card.name}</h3><VisualCardExplanation G={G} name={card.name} description={r1 ? describeR1Card(G,card.name) : describeClassicCard(card.name)}/><div className="sk-rules-card-footer"><small>{t('copies',{count:card.count})}</small><button type="button" onClick={back}>{t('backCards')}</button></div></div>
            </section>}
            {families.map(family => {
                const entries=inventory.filter(entry => tone(entry.name)===family)
                return entries.length ? <section key={family} className="sk-rules-family"><h3>{t(family)}</h3>
                    <div className="sk-rules-card-grid">{entries.map(entry => <R1Card key={entry.name} name={entry.name} interactive aria-label={entry.name} aria-pressed={selected===entry.name} onClick={event => select(entry.name,event)}/>)}</div>
                </section> : null
            })}
        </div>}
    </div>
}

// Only public edition/format preferences travel to the reference page.
export function rulesPageHref(G, preferences) {
    const edition = G?.ruleset !== 'R1' ? 'classic' : G.boardSize ? 'dynamic' : 'fixed'
    const params = {edition, format:G?.format==='Dominion'?'Dominion':'Race', theme:preferences?.theme==='dark'?'dark':'light', lang:preferences?.locale || 'en'}
    return preferences?.rulesPageHref?.(params) || (process.env.PUBLIC_URL || '') + '/#/rules?' + new URLSearchParams(params)
}

function RulesDialog({ G, id, onClose, preferences }) {
    const dialog = useRef(null)
    useEffect(() => {
        const node = dialog.current
        if (typeof node.showModal === 'function') node.showModal()
        else node.setAttribute('open','')
        return () => { if (node.open && typeof node.close==='function') node.close() }
    }, [])
    const close = () => {
        if (typeof dialog.current?.close === 'function') dialog.current.close()
        else dialog.current?.removeAttribute('open')
        onClose()
    }
    return <dialog ref={dialog} id={id} className="sk-rules-dialog" aria-label={t('rules')}
        onCancel={event => {event.preventDefault();event.stopPropagation();close()}}
        onKeyDown={event => {if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}}}>
        <section className="sk-rules-surface" aria-label={t('rules')}>
            <header className="sk-rules-header"><h2>{t('rules')}</h2>
                <a className="sk-rules-page-link" href={rulesPageHref(G,preferences)} target="_blank" rel="noopener noreferrer" aria-label={t('rulesNewTab')}>{t('openRulesPage')}</a>
                <CloseButton label={t('close')} onClick={close}/>
            </header>
            <div className="sk-rules-scroll"><RulesReference G={G}/></div>
        </section>
    </dialog>
}

export function RulesPageContent({ G }) {
    return <main className="sk-rules-page sk-rules-surface">
        <header className="sk-rules-header"><h1>{t('rules')}</h1></header>
        <RulesReference G={G}/>
    </main>
}
export function rulesReferenceState(edition,format) {
    return edition==='classic' ? {} : {ruleset:'R1', ...(edition==='fixed'?{}:{boardSize:34,dynamicDeckVersion:DYNAMIC_DECK_VERSION}), format:format==='Dominion'?'Dominion':'Race'}
}

export default function MatchUtilities({ G, hidden = false, settingsOnly = false }) {
    const preferences = useContext(MatchPreferencesContext)
    const onLeave = useContext(MatchLeaveContext)
    const chrome = useContext(MatchChromeContext)
    const [open, setOpen] = useState(null)
    const panelId = useId()
    const active = useRef(null)
    const close = () => { setOpen(null); active.current?.focus() }
    return <div hidden={hidden} className="sk-roster-utilities" onKeyDown={event => {
        if (event.key === 'Escape' && open) { event.stopPropagation(); close() }
    }}>
        <div className="sk-roster-utility-row" role="group" aria-label={t('utilities')}>
            {(settingsOnly ? ['settings'] : tools).map(kind => <button key={kind} type="button" className="sk-roster-utility" title={t(kind)}
                aria-label={t(kind)} aria-haspopup={kind==='rules'?'dialog':undefined} aria-expanded={open === kind} aria-controls={open === kind ? panelId : undefined}
                onClick={event => { active.current = event.currentTarget; setOpen(value => value === kind ? null : kind) }}>
                <UtilityIcon kind={kind}/>
            </button>)}
        </div>
        {open === 'rules' && <RulesDialog G={G} id={panelId} onClose={close} preferences={preferences}/>}
        {open === 'settings' && <section id={panelId} className="sk-roster-utility-panel" data-utility={open} aria-label={t(open)}>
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
                {chrome?.settings}
                {!preferences && !onLeave && !chrome?.settings && <p>{t('noPrefs')}</p>}
            </div>}
        </section>}
    </div>
}
