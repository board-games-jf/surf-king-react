import React, { useState } from 'react'
import { MATCH_FORMATS, adaptiveMatchInfo, adaptiveStartingResources } from '../../game/r1/matchSetup'
import cardBack from '../../assets/cards/r1/cardback.webp'
import { MAX_ENERGY } from '../../game/SurfKingGame'
import { R1_INVENTORY, R1_ADAPTIVE_INVENTORY } from '../../game/r1/SurfKingR1'
import './MatchSetup.css'
import { BOT_LEVELS, SOLO_EXAMPLE, botLabel, controllerFor, isBot } from '../../game/bots/controllers'

const editions = [
    { id: 'adaptive', title: 'Dynamic Board', subtitle: 'Current playtest', description: 'Board size adjusts to the number of players (23, 37 or 53 hexes). Choose Random or Strategic Draft.' },
    { id: 'R1', title: 'Fixed Board', subtitle: 'R1 reference', description: 'Full 53-hex board regardless of player count. Previous R1 balance and random starts.' },
    { id: 'legacy', title: 'Classic', subtitle: 'Original rules', description: 'Original cards, starting order and movement rules.' },
]
const icons = ['⚔', '🏆', '♛']
const ordinal = slot => (slot + 1) + (slot === 0 ? 'st' : slot === 1 ? 'nd' : slot === 2 ? 'rd' : 'th')

function ResourceCount({ value, type, base = 2 }) {
    return <span className={'sk-resource sk-resource--' + type} aria-label={value + ' ' + type}>
        <strong>{value}</strong>
        {Array.from({ length: value }, (_, i) => <span key={i} data-extra={i >= base} aria-hidden="true">{type === 'energy' ? 'ϟ' : '▰'}</span>)}
        {value > base && <small>+{value - base}</small>}
    </span>
}

export default function MatchSetup({ onPlay }) {
    const [numPlayers, setNumPlayers] = useState(2)
    const [controllers, setControllers] = useState([])
    const [positions, setPositions] = useState('random')
    const [ruleset, setRuleset] = useState('adaptive')
    const info = adaptiveMatchInfo(numPlayers)
    const mode = MATCH_FORMATS.find(m => m.id === info.format)
    const adaptive = ruleset === 'adaptive'
    const counts = adaptive ? mode.players : [2, 3, 4, 5, 6, 7]
    const edition = editions.find(item => item.id === ruleset)
    const resourcesFor = slot => adaptive ? adaptiveStartingResources(numPlayers, slot, positions) :
        { energy: ruleset === 'legacy' ? MAX_ENERGY : 2, cards: 2 }
    // Classic createDeck has 64 cards; its inventory differs from R1. Guarded by a regression test.
    const deckSize = ruleset === 'legacy' ? 64 : (adaptive ? R1_ADAPTIVE_INVENTORY : R1_INVENTORY).reduce((total, [, count]) => total + count, 0)
    const dealtCards = Array.from({ length: numPlayers }, (_, slot) => resourcesFor(slot).cards).reduce((total, count) => total + count, 0)
    const participants = Array.from({ length: numPlayers }, (_, id) => ruleset === 'legacy' ? 'human' : controllerFor(controllers, id))
    const startLabel = adaptive ? positions === 'draft' ? 'Strategic Draft' : 'Random' : ruleset === 'R1' ? 'Random starts' : 'Fixed starts'
    return <main className="sk-match-setup">
        <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>
        <header className="sk-setup-brand"><img src={cardBack} alt="Surf King" className="sk-setup-logo"/><h1>Start Match</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Match configuration">
                <h2>Game Edition</h2>
                <div className="sk-setup-editions" role="group" aria-label="Game Edition">
                    {editions.map(item => <button key={item.id} type="button" aria-pressed={ruleset === item.id} onClick={() => setRuleset(item.id)}>
                        <strong>{item.title}</strong><small>{item.subtitle}</small>
                    </button>)}
                </div>
                <p className="sk-edition-description" role="status">{edition.description}</p>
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
                    {[2,3,4,5,6,7].map(n => <button type="button" key={n} aria-label={n + ' players'} aria-pressed={n === numPlayers}
                        disabled={!counts.includes(n)} onClick={() => setNumPlayers(n)}>{n}</button>)}
                </div>
                {ruleset !== 'legacy' && <section className="sk-setup-bots" aria-label="Player controllers">
                    <h2>Players</h2>
                    <button type="button" onClick={() => { setNumPlayers(4); setControllers(SOLO_EXAMPLE.slice()) }}>Solo example · 3 bots</button>
                    <div className="sk-setup-controller-grid">
                        {participants.map((value, id) => <label key={id}>Player {id + 1}
                            <select aria-label={'Player ' + (id + 1) + ' controller'} value={value}
                                onChange={event => setControllers(previous => {
                                    const next = previous.slice()
                                    next[id] = event.target.value
                                    return next
                                })}>
                                {['human', ...BOT_LEVELS].map(level => <option key={level} value={level}>{botLabel(level)}</option>)}
                            </select>
                        </label>)}
                    </div>
                </section>}
                {ruleset === 'legacy' && <p className="sk-setup-caption">Bot opponents are not yet available for Classic.</p>}
                {adaptive && <>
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
                    <p className="sk-setup-caption">{dealtCards} cards dealt · {deckSize - dealtCards} in the draw pile.{adaptive && ' Same deck in Random and Strategic Draft.'}</p>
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
            <button type="button" className="sk-setup-play" onClick={() => onPlay({ numPlayers, ruleset, positions: adaptive ? positions : 'random', ...(participants.some(isBot) ? { controllers: participants } : {}) })}>▶ Play</button>
        </footer>
    </main>
}
