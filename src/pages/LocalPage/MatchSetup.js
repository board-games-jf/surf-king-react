import React, { useState } from 'react'
import { MATCH_FORMATS, adaptiveMatchInfo, adaptiveStartingResources } from '../../game/r1/matchSetup'
import { R1_ADAPTIVE_INVENTORY } from '../../game/r1/SurfKingR1'
import './MatchSetup.css'

const icons = ['⚔', '🏆', '♛']
const ordinal = slot => (slot + 1) + (slot === 0 ? 'st' : slot === 1 ? 'nd' : slot === 2 ? 'rd' : 'th')

function ResourceCount({ value, type }) {
    return <span className={'sk-resource sk-resource--' + type} aria-label={value + ' ' + type}>
        <strong>{value}</strong>
        {Array.from({ length: value }, (_, i) => <span key={i} data-extra={i >= 2} aria-hidden="true">{type === 'energy' ? 'ϟ' : '▰'}</span>)}
        {value > 2 && <small>+1</small>}
    </span>
}

export default function MatchSetup({ onPlay }) {
    const [numPlayers, setNumPlayers] = useState(2)
    const [positions, setPositions] = useState('random')
    const [ruleset, setRuleset] = useState('adaptive')
    const info = adaptiveMatchInfo(numPlayers)
    const mode = MATCH_FORMATS.find(m => m.id === info.format)
    const adaptive = ruleset === 'adaptive'
    const counts = adaptive ? mode.players : [2, 3, 4, 5, 6, 7]
    const deckSize = R1_ADAPTIVE_INVENTORY.reduce((total, [, count]) => total + count, 0)
    const dealtCards = Array.from({ length: numPlayers }, (_, slot) => adaptiveStartingResources(numPlayers, slot, positions).cards).reduce((total, count) => total + count, 0)
    const legacyName = ruleset === 'R1' ? 'R1 reference pilot' : 'Original rules'
    return <main className="sk-match-setup">
        <div className="sk-setup-scenery" aria-hidden="true"><div className="sk-setup-sun"/><div className="sk-setup-wave"/><div className="sk-setup-palm"/></div>
        <header className="sk-setup-brand"><span aria-hidden="true">♛</span><strong>Surf King</strong><h1>Start Match</h1></header>
        <div className="sk-setup-layout">
            <section className="sk-setup-panel sk-setup-options" aria-label="Match configuration">
                <h2><span>1</span> Choose game mode</h2>
                <div className="sk-setup-modes">
                    {MATCH_FORMATS.map((m, i) => <button type="button" key={m.id} aria-pressed={adaptive && mode.id === m.id}
                        onClick={() => { setRuleset('adaptive'); if (!m.players.includes(numPlayers)) setNumPlayers(m.players[0]) }}>
                        <span className="sk-mode-icon" aria-hidden="true">{icons[i]}</span><strong>{m.id}</strong>
                        <small>{m.players.length === 1 ? m.players[0] : m.players[0] + '–' + m.players[m.players.length - 1]} players</small>
                        <span className="sk-mode-copy">{m.description}</span>
                    </button>)}
                </div>
                <h2><span>2</span> Choose number of players</h2>
                <div className="sk-setup-counts" role="group" aria-label="Number of players">
                    {[2,3,4,5,6,7].map(n => <button type="button" key={n} aria-label={n + ' players'} aria-pressed={n === numPlayers}
                        disabled={!counts.includes(n)} onClick={() => setNumPlayers(n)}>{n}</button>)}
                </div>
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
                <details className="sk-setup-legacy">
                    <summary>Legacy Rules{!adaptive && ' · ' + legacyName}</summary>
                    <div role="group" aria-label="Rule versions">
                        {[['adaptive','Adaptive playtest'],['R1','R1 reference pilot'],['legacy','Original rules']].map(([id,label]) =>
                            <button key={id} type="button" aria-pressed={ruleset === id} onClick={() => setRuleset(id)}>{label}</button>)}
                    </div>
                    <small>Previous rule versions are retained for comparison; Strategic Draft is adaptive only.</small>
                </details>
            </section>
            <section className="sk-setup-panel sk-setup-summary" aria-label="Match summary">
                <h2>Match Summary</h2>
                <div className="sk-setup-summary-title"><strong>{adaptive ? info.format : legacyName}</strong><span>{numPlayers} players · {adaptive ? positions === 'draft' ? 'Strategic Draft' : 'Random' : 'Legacy'}</span></div>
                {adaptive ? <>
                    <div className="sk-setup-stats">
                        <span><strong>{info.hexes}</strong> Hexagons</span><span><strong>{info.sharks}</strong> Sharks</span><span><strong>{deckSize}</strong> Deck cards</span>
                    </div>
                    <p className="sk-setup-caption">{dealtCards} cards dealt · {deckSize - dealtCards} in the draw pile. Same deck in Random and Strategic Draft.</p>
                    <h3>Starting resources</h3>
                    <p className="sk-setup-caption">Later turns may receive extra energy or cards to balance initiative. Gold highlights and +1 show the bonus.</p>
                    <table className="sk-setup-resources"><thead><tr><th scope="col">Turn order</th><th scope="col">ϟ Energy</th><th scope="col">▰ Cards</th></tr></thead><tbody>
                        {Array.from({ length: numPlayers }, (_, slot) => {
                            const resources = adaptiveStartingResources(numPlayers, slot, positions)
                            return <tr key={slot}><th scope="row">{ordinal(slot)}{slot === numPlayers - 1 && <small> · Last</small>}</th>
                                <td><ResourceCount type="energy" value={resources.energy}/></td><td><ResourceCount type="cards" value={resources.cards}/></td></tr>
                        })}
                    </tbody></table>
                    {positions === 'draft' && <p className="sk-setup-draft-note">◎ Last player chooses first. First player receives the remaining hex. Hands stay hidden until the race starts.</p>}
                    <h3>What to expect</h3>
                    <p>{mode.description}</p><p>🏁 First to reach the beach wins.{info.lastStanding && ' You can also win by being the last surfer standing.'}</p>
                    <p className="sk-setup-caption">Move and play cards from round 1. Attacks unlock in round 2. Avoid hazards.</p>
                </> : <><h3>What to expect</h3><p>{ruleset === 'R1' ? 'Earlier R1 pilot with a fixed 53-hex board and reference card rules.' : 'Original Surf King rules, retained for comparison.'}</p><p>Starting positions and resources follow the selected legacy rules.</p></>}
                <button type="button" className="sk-setup-play" onClick={() => onPlay({ numPlayers, ruleset, positions: adaptive ? positions : 'random' })}>▶ Play</button>
                <small className="sk-setup-caption">Local playtest · Experimental balance</small>
            </section>
        </div>
    </main>
}
