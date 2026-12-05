import React, { useRef, useState } from 'react'
import { Action } from '../../components/Board/CoastalPrimitives'
import { localHomeText } from './setupText'
import { MATCH_FORMATS, adaptiveMatchInfo, adaptiveStartingResources } from '../../game/r1/matchSetup'
import cardBack from '../../assets/cards/r1/cardback.webp'
import { MAX_ENERGY } from '../../game/SurfKingGame'
import { R1_INVENTORY, R1_ADAPTIVE_INVENTORY } from '../../game/r1/SurfKingR1'
import './MatchSetup.css'
import { controllerFor, isBot, SOLO_EXAMPLE } from '../../game/bots/controllers'
import PlayerControllerPicker from './PlayerControllerPicker'

const editions = [
    { id: 'adaptive', title: 'Dynamic Board', subtitle: 'Current playtest', description: 'Board size adjusts to the number of players (22, 34 or 50 hexes). Choose Random or Strategic Draft.' },
    { id: 'R1', title: 'Fixed Board', subtitle: 'R1 reference', description: 'Full 53-hex board regardless of player count. Previous R1 balance and random starts.' },
    { id: 'legacy', title: 'Classic', subtitle: 'Original rules', description: 'Original cards, starting order and movement rules.' },
]
const supportedCounts = [2, 3, 4, 5, 6, 7]
const icons = ['⚔', '🏆', '♛']
const ordinal = slot => (slot + 1) + (slot === 0 ? 'st' : slot === 1 ? 'nd' : slot === 2 ? 'rd' : 'th')

function ResourceCount({ value, type, base = 2 }) {
    return <span className={'sk-resource sk-resource--' + type} aria-label={value + ' ' + type}>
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
    const startLabel = adaptive ? positions === 'draft' ? 'Strategic Draft' : 'Random' : ruleset === 'R1' ? 'Random starts' : 'Fixed starts'
    return <main ref={root} className={coastal ? "sk-match-setup sk-local-setup-current" : preview ? "sk-match-setup sk-setup-preview" : "sk-match-setup"}>
        {!coastal && <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>}
        <header className="sk-setup-brand">{!coastal && <img src={cardBack} alt="Surf King" className="sk-setup-logo"/>}<h1>{solo ? 'Play vs Bots' : online ? 'Play with Friends' : 'Start Match'}</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Match configuration">
                {preview && <p className="sk-setup-caption"><strong>Design review only</strong> · No online service is connected.</p>}
                <h2>Game Edition</h2>
                <div className="sk-setup-editions" role="group" aria-label="Game Edition">
                    {editions.filter(item => !online || item.id === 'adaptive').map(item => <button key={item.id} type="button" aria-pressed={ruleset === item.id} disabled={online} onClick={() => setRuleset(item.id)}>
                        <strong>{item.title}</strong><small>{item.subtitle}</small>
                    </button>)}
                </div>
                <p className="sk-edition-description" role="status">{online ? 'Dynamic board with randomly assigned starting positions.' : edition.description}</p>
                {adaptive && <><h2><span>1</span> Choose game mode</h2>
                <div className="sk-setup-modes">
                    {MATCH_FORMATS.map((m, i) => <button type="button" key={m.id} aria-pressed={adaptive && mode.id === m.id}
                        onClick={() => { setRuleset('adaptive'); if (!m.players.includes(numPlayers)) setNumPlayers(m.players[0]) }}>
                        <span className="sk-mode-icon" aria-hidden="true">{icons[i]}</span><strong>{m.id}</strong>
                        <small>{m.players.length === 1 ? m.players[0] : m.players[0] + '–' + m.players[m.players.length - 1]} players</small>
                        <span className="sk-mode-copy">{m.description}</span>
                    </button>)}
                </div></>}
                <h2><span>{adaptive ? 2 : 1}</span> Choose number of players</h2>
                <div className="sk-setup-counts" role="group" aria-label="Number of players">
                    {supportedCounts.map(n => <button type="button" key={n} aria-label={n + ' players'} aria-pressed={n === numPlayers}
                        disabled={!counts.includes(n)} onClick={() => setNumPlayers(n)}>{n}</button>)}
                </div>
                {online && <p className="sk-setup-caption">{solo ? 'You are Player 1. All other seats are bots.' : 'You are the host. Other human seats are reserved for invited friends.'}</p>}
                <PlayerControllerPicker participants={participants} lockFirst={online} botsOnly={solo}
                    text={coastal ? localHomeText : undefined} popoverContainer={coastal ? () => root.current?.closest(".sk-next") : undefined}
                    onPreset={preset => setControllers(Array.from({ length: supportedCounts[supportedCounts.length - 1] }, (_, id) => id === 0 ? 'human' : preset))}
                    onChange={(id, value) => setControllers(previous => {
                    if ((online && id === 0) || (solo && !isBot(value))) return previous
                    const next = previous.slice()
                    next[id] = value
                    return next
                })}/>
                {adaptive && !online && <>
                    <h2><span>3</span> Starting positions</h2>
                    <div className="sk-setup-positions" role="group" aria-label="Starting positions">
                        <button type="button" aria-pressed={positions === 'random'} onClick={() => setPositions('random')}>
                            <strong>⤨ Random <small>Default</small></strong><span>Positions are assigned randomly. Start immediately.</span>
                            <span className="sk-setup-note">Fast setup · Current starting bonuses</span>
                        </button>
                        <button type="button" aria-pressed={positions === 'draft'} onClick={() => setPositions('draft')}>
                            <strong>◎ Strategic Draft <small>Experimental</small></strong><span>Choose a starting hex in reverse turn order. Last player chooses first.</span>
                            <span className="sk-setup-note">More strategy · Adjusted starting bonuses</span>
                        </button>
                    </div>
                </>}
                {!adaptive && <div className="sk-edition-notice">
                    <strong>{edition.title} rules selected</strong>
                    <p>{ruleset === 'R1' ? 'All player counts use the full board, shuffled initiative and random starting hexes.' : 'All player counts use the full board with fixed starting hexes and player order.'}</p>
                    <p>Duel, Competition, Dominion and Strategic Draft are only available in the Dynamic Board edition.</p>
                    <button type="button" onClick={() => setRuleset('adaptive')}>Return to Dynamic Board</button>
                </div>}
            </section>
            <section className="sk-setup-panel sk-setup-summary" aria-label="Match summary">
                <h2>Match Summary</h2>
                <div className="sk-setup-summary-title"><strong>{adaptive ? info.format : edition.title}</strong><span>{numPlayers} players · {startLabel} · {edition.title} edition</span></div>
                <>
                    <div className="sk-setup-stats">
                        <span><strong>{adaptive ? info.hexes : 53}</strong> Hexagons</span><span><strong>{adaptive ? info.sharks : 4}</strong> Sharks</span><span><strong>{deckSize}</strong> Deck cards</span>
                    </div>
                    <p className="sk-setup-caption">{dealtCards} cards dealt · {deckSize - dealtCards} in the draw pile.{adaptive && !online && ' Same deck in Random and Strategic Draft.'}</p>
                    <h3>Starting resources</h3>
                    <p className="sk-setup-caption">{adaptive ? 'Later turns may receive extra energy or cards to balance initiative. Gold highlights and +1 show the bonus.' : 'All players start with the same resources. No initiative bonuses.'}</p>
                    <table className="sk-setup-resources"><thead><tr><th scope="col">Turn order</th><th scope="col">ϟ Energy</th><th scope="col">▰ Cards</th></tr></thead><tbody>
                        {Array.from({ length: numPlayers }, (_, slot) => {
                            const resources = resourcesFor(slot)
                            return <tr key={slot}><th scope="row">{ordinal(slot)}{slot === numPlayers - 1 && <small> · Last</small>}</th>
                                <td><ResourceCount type="energy" value={resources.energy} base={ruleset === 'legacy' ? MAX_ENERGY : 2}/></td><td><ResourceCount type="cards" value={resources.cards}/></td></tr>
                        })}
                    </tbody></table>
                    {adaptive && positions === 'draft' && <p className="sk-setup-draft-note">◎ Last player chooses first. First player receives the remaining hex. Hands stay hidden until the race starts.</p>}
                    <h3>What to expect</h3>
                    <p>{adaptive ? mode.description : edition.description}</p><p>🏁 First to reach the beach wins.{adaptive && info.lastStanding && ' You can also win by being the last surfer standing.'}</p>
                    <p className="sk-setup-caption">{ruleset === 'legacy' ? 'Original movement and card rules.' : 'Move and play cards from round 1. Attacks unlock in round 2. Avoid hazards.'}</p>
                </>
            </section>
        </div>
        <footer className="sk-setup-footer">
            <div><strong>{adaptive ? info.format : edition.title} · {numPlayers} players</strong><small>{startLabel} · {edition.title}</small></div>
            {onBack && <button type="button" className="sk-setup-back" onClick={onBack}>Back</button>}
            <SetupAction className="sk-setup-play" disabled={!onPlay || (preview && solo)} onClick={() => onPlay({ numPlayers, ruleset, positions: adaptive ? positions : 'random', ...(online || participants.some(isBot) ? { controllers: participants } : {}) })}>{submitLabel || (preview ? solo ? 'Start private match' : 'Preview lobby' : coastal ? localHomeText('play') : '▶ Play')}</SetupAction>
        </footer>
    </main>
}

function LegacyAction({ tone, ...props }) { return <button type="button" {...props}/> }
