import React, { useRef, useState } from 'react'
import { Action } from '../../components/Board/CoastalPrimitives'
import { englishSetupText, setupText, localHomeText } from './setupText'
import { MATCH_FORMATS, adaptiveMatchInfo, adaptiveStartingResources } from '../../game/r1/matchSetup'
import cardBack from '../../assets/cards/r1/cardback.webp'
import { MAX_ENERGY } from '../../game/SurfKingGame'
import { R1_INVENTORY, R1_ADAPTIVE_INVENTORY } from '../../game/r1/SurfKingR1'
import './MatchSetup.css'
import { controllerFor, isBot, SOLO_EXAMPLE } from '../../game/bots/controllers'
import PlayerControllerPicker from './PlayerControllerPicker'

const editions = ['adaptive', 'R1', 'legacy'].map(id => ({ id }))
const supportedCounts = [2, 3, 4, 5, 6, 7]
const icons = ['⚔', '🏆', '♛']
const ordinal = slot => (slot + 1) + (slot === 0 ? 'st' : slot === 1 ? 'nd' : slot === 2 ? 'rd' : 'th')

function ResourceCount({ value, type, base = 2, t }) {
    return <span className={'sk-resource sk-resource--' + type} aria-label={t(type === 'energy' ? 'energyCount' : 'cardCount', { count: value })}>
        <strong>{value}</strong>
        {Array.from({ length: value }, (_, i) => <span key={i} data-extra={i >= base} aria-hidden="true">{type === 'energy' ? 'ϟ' : '▰'}</span>)}
        {value > base && <small>+{value - base}</small>}
    </span>
}

export default function MatchSetup({ onPlay, participantMode = 'local', initialSetup, preview = false, onBack, submitLabel, current = false }) {
    const online = participantMode !== 'local'
    const coastal = current && !online
    const root = useRef(null)
    const SetupAction = coastal ? Action : LegacyAction
    const t = coastal ? setupText : englishSetupText
    const solo = participantMode === 'bots'
    const [numPlayers, setNumPlayers] = useState(initialSetup?.numPlayers ?? 2)
    const [controllers, setControllers] = useState(() => initialSetup?.controllers ?? (solo ? SOLO_EXAMPLE.slice() : []))
    const [localPositions, setPositions] = useState(initialSetup?.positions ?? 'random')
    const [localRuleset, setRuleset] = useState(initialSetup?.ruleset ?? 'adaptive')
    const positions = online ? 'random' : localPositions
    const ruleset = online ? 'adaptive' : localRuleset
    const info = adaptiveMatchInfo(numPlayers)
    const mode = MATCH_FORMATS.find(m => m.id === info.format)
    const adaptive = ruleset === 'adaptive'
    const counts = adaptive ? mode.players : supportedCounts
    const edition = editions.find(item => item.id === ruleset)
    const resourcesFor = slot => adaptive ? adaptiveStartingResources(numPlayers, slot, positions) :
        { energy: ruleset === 'legacy' ? MAX_ENERGY : 2, cards: 2 }
    // Classic createDeck has 64 cards; its inventory differs from R1. Guarded by a regression test.
    const deckSize = ruleset === 'legacy' ? 64 : (adaptive ? R1_ADAPTIVE_INVENTORY : R1_INVENTORY).reduce((total, [, count]) => total + count, 0)
    const dealtCards = Array.from({ length: numPlayers }, (_, slot) => resourcesFor(slot).cards).reduce((total, count) => total + count, 0)
    const participants = Array.from({ length: numPlayers }, (_, id) => {
        if (online && id === 0) return 'human'
        const value = controllerFor(controllers, id)
        return solo && !isBot(value) ? 'medium' : value
    })
    const startLabel = t(adaptive ? positions === 'draft' ? 'draft' : 'random' : ruleset === 'R1' ? 'randomStarts' : 'fixedStarts')
    const editionTitle = t(edition.id + 'Title')
    const formatTitle = adaptive ? t(info.format) : editionTitle
    const modeDescription = m => t(m.id + 'Description')
    return <main ref={root} className={coastal ? "sk-match-setup sk-local-setup-current" : preview ? "sk-match-setup sk-setup-preview" : "sk-match-setup"}>
        {!coastal && <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>}
        <header className="sk-setup-brand">{!coastal && <img src={cardBack} alt="Surf King" className="sk-setup-logo"/>}<h1>{solo ? 'Play vs Bots' : online ? 'Play with Friends' : t('start')}</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label={t("configuration")}>
                {preview && <p className="sk-setup-caption"><strong>Design review only</strong> · No online service is connected.</p>}
                <h2>{t("edition")}</h2>
                <div className="sk-setup-editions" role="group" aria-label={t("edition")}>
                    {editions.filter(item => !online || item.id === 'adaptive').map(item => <SetupAction tone="secondary" key={item.id} type="button" aria-pressed={ruleset === item.id} disabled={online} onClick={() => setRuleset(item.id)}>
                        <strong>{t(item.id + "Title")}</strong><small>{t(item.id + "Subtitle")}</small>
                    </SetupAction>)}
                </div>
                <p className="sk-edition-description" role="status">{online ? 'Dynamic board with randomly assigned starting positions.' : t(edition.id + 'Description')}</p>
                {adaptive && <><h2><span>1</span> {t("chooseMode")}</h2>
                <div className="sk-setup-modes">
                    {MATCH_FORMATS.map((m, i) => <SetupAction tone="secondary" type="button" key={m.id} aria-pressed={adaptive && mode.id === m.id}
                        onClick={() => { setRuleset('adaptive'); if (!m.players.includes(numPlayers)) setNumPlayers(m.players[0]) }}>
                        <span className="sk-mode-icon" aria-hidden="true">{icons[i]}</span><strong>{t(m.id)}</strong>
                        <small>{t('players', { count: m.players.length === 1 ? m.players[0] : m.players[0] + '–' + m.players[m.players.length - 1] })}</small>
                        <span className="sk-mode-copy">{modeDescription(m)}</span>
                    </SetupAction>)}
                </div></>}
                <h2><span>{adaptive ? 2 : 1}</span> {t("chooseCount")}</h2>
                <div className="sk-setup-counts" role="group" aria-label={t("count")}>
                    {supportedCounts.map(n => <SetupAction tone="secondary" type="button" key={n} aria-label={t('players', { count: n })} aria-pressed={n === numPlayers}
                        disabled={!counts.includes(n)} onClick={() => setNumPlayers(n)}>{n}</SetupAction>)}
                </div>
                {online && <p className="sk-setup-caption">{solo ? 'You are Player 1. All other seats are bots.' : 'You are the host. Other human seats are reserved for invited friends.'}</p>}
                <PlayerControllerPicker participants={participants} lockFirst={online} botsOnly={solo}
                    text={coastal ? (key, values) => key === "allBots" ? t("vsAI") : localHomeText(key, values) : undefined} popoverContainer={coastal ? () => root.current?.closest(".sk-next") : undefined}
                    onPreset={preset => setControllers(Array.from({ length: supportedCounts[supportedCounts.length - 1] }, (_, id) => id === 0 ? 'human' : preset))}
                    onChange={(id, value) => setControllers(previous => {
                    if ((online && id === 0) || (solo && !isBot(value))) return previous
                    const next = previous.slice()
                    next[id] = value
                    return next
                })}/>
                {adaptive && !online && <>
                    <h2><span>3</span> {t("positions")}</h2>
                    <div className="sk-setup-positions" role="group" aria-label={t("positions")}>
                        <SetupAction tone="secondary" type="button" aria-pressed={positions === 'random'} onClick={() => setPositions('random')}>
                            <strong>⤨ {t("random")} <small>{t("default")}</small></strong><span>{t("randomDescription")}</span>
                            <span className="sk-setup-note">{t("randomNote")}</span>
                        </SetupAction>
                        <SetupAction tone="secondary" type="button" aria-pressed={positions === 'draft'} onClick={() => setPositions('draft')}>
                            <strong>◎ {t("draft")} <small>{t("experimental")}</small></strong><span>{t("draftDescription")}</span>
                            <span className="sk-setup-note">{t("draftNote")}</span>
                        </SetupAction>
                    </div>
                </>}
                {!adaptive && <div className="sk-edition-notice">
                    <strong>{t("selected", { edition: editionTitle })}</strong>
                    <p>{t(ruleset === 'R1' ? 'fixedNotice' : 'classicNotice')}</p>
                    <p>{t("dynamicOnly")}</p>
                    <SetupAction tone="secondary" type="button" onClick={() => setRuleset('adaptive')}>{t("returnDynamic")}</SetupAction>
                </div>}
            </section>
            <section className="sk-setup-panel sk-setup-summary" aria-label={t("summary")}>
                <h2>{coastal ? t("summary") : "Match Summary"}</h2>
                <div className="sk-setup-summary-title"><strong>{formatTitle}</strong><span>{t("summaryTitle", { count: numPlayers, start: startLabel, edition: editionTitle })}</span></div>
                <>
                    <div className="sk-setup-stats">
                        <span><strong>{adaptive ? info.hexes : 53}</strong> {t("hexes")}</span><span><strong>{adaptive ? info.sharks : 4}</strong> {t("sharks")}</span><span><strong>{deckSize}</strong> {t("deck")}</span>
                    </div>
                    <p className="sk-setup-caption">{t("dealt", { dealt: dealtCards, remaining: deckSize - dealtCards })}{adaptive && !online && " " + t("sameDeck")}</p>
                    <h3>{t("resources")}</h3>
                    <p className="sk-setup-caption">{t(adaptive ? 'bonus' : 'sameResources')}</p>
                    <table className="sk-setup-resources"><thead><tr><th scope="col">{t("order")}</th><th scope="col">ϟ {t("energy")}</th><th scope="col">▰ {t("cards")}</th></tr></thead><tbody>
                        {Array.from({ length: numPlayers }, (_, slot) => {
                            const resources = resourcesFor(slot)
                            return <tr key={slot}><th scope="row">{coastal ? t("ordinal", { number: slot + 1 }) : ordinal(slot)}{slot === numPlayers - 1 && <small> · {t("last")}</small>}</th>
                                <td><ResourceCount t={t} type="energy" value={resources.energy} base={ruleset === 'legacy' ? MAX_ENERGY : 2}/></td><td><ResourceCount t={t} type="cards" value={resources.cards}/></td></tr>
                        })}
                    </tbody></table>
                    {adaptive && positions === 'draft' && <p className="sk-setup-draft-note">◎ {t("draftDetails")}</p>}
                    <h3>{t("expect")}</h3>
                    <p>{adaptive ? modeDescription(mode) : t(edition.id + 'Description')}</p><p>🏁 {t('win')}{adaptive && info.lastStanding && ' ' + t('lastWin')}</p>
                    <p className="sk-setup-caption">{t(ruleset === 'legacy' ? 'classicRules' : 'r1Rules')}</p>
                </>
            </section>
        </div>
        <footer className="sk-setup-footer">
            <div><strong>{formatTitle} · {t("players", { count: numPlayers })}</strong><small>{startLabel} · {editionTitle}</small></div>
            {onBack && <SetupAction tone="secondary" type="button" className="sk-setup-back" onClick={onBack}>{t("back")}</SetupAction>}
            <SetupAction className="sk-setup-play" disabled={!onPlay || (preview && solo)} onClick={() => onPlay({ numPlayers, ruleset, positions: adaptive ? positions : 'random', ...(online || participants.some(isBot) ? { controllers: participants } : {}) })}>{submitLabel || (preview ? solo ? 'Start private match' : 'Preview lobby' : coastal ? localHomeText('play') : '▶ Play')}</SetupAction>
        </footer>
    </main>
}

function LegacyAction({ tone, ...props }) { return <button type="button" {...props}/> }
