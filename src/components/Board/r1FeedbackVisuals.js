import { hexNumber } from '../../map/layout/hexNumber'
import React from 'react'
import intl from 'react-intl-universal'
import { editionEnergyCap } from '../../game/editionPresentation'
import './VisualGameLanguage.css'
import CardCategoryIcon from './CardCategoryIcon'
import Chevron from '../Icons/Chevron'
import SurfboardDiceIcon from './SurfboardDiceIcon'
import { CHANGE_RANGE, r1AttackRange, r1PlacementRange } from '../../game/r1/SurfKingR1'
export { terrainArt } from './r1CardArt'

export function HexBadge({ id, activeCellIds }) {
    return <span className="r1-hex-badge" aria-hidden="true">{hexNumber(id, activeCellIds)}</span>
}

export function FeedbackIcon({ kind }) {
    if (kind === 'dice') return <SurfboardDiceIcon/>
    if (kind === 'dropIn') return <CardCategoryIcon tone="attack" className="r1-feedback-icon"/>
    const doubleChevron = <path d="m5 5 7 7-7 7m8-14 7 7-7 7"/>
    const paths = {
        energy: <path d="M13 2 4 14h7l-1 8 10-13h-7z" fill="currentColor" stroke="none"/>,
        range: <g data-icon="hex-range" strokeWidth="1.5">
            <path d="M1 17l2.5-4.33h5L11 17l-2.5 4.33h-5z M8.5 12.67l2.5-4.33h5l2.5 4.33-2.5 4.33h-5z M16 8.34L18.5 4h5l2.5 4.34L23.5 12.67h-5z" transform="translate(.1 1) scale(.88)"/>
            <path d="m4.5 16 6.6-3.8 6.6-3.8" strokeDasharray="1 2"/>
        </g>,
        hex: <path data-icon="hex" d="m12 2 9 5v10l-9 5-9-5V7z"/>,
        move: doubleChevron,
        swap: <path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>,
        endTurn: doubleChevron,
        shield: <path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/>,
        dropInShield: <><path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="M7 13q3-5 5-1t5 0"/></>,
        crown: <><path d="m3 7 5 5 4-7 4 7 5-5-2 12H5z"/><path d="M6 22h12"/></>,
        swirl: <path d="M21 8c-2-5-12-5-15 0-4 6 5 12 10 7 4-4-3-7-5-3m-8 5c3 5 12 5 16 0"/>,
        check: <path d="m5 12 4 4L19 6"/>,
        active: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></>,
        favorable: <path d="m3 16 6-6 4 4 8-8m-6 0h6v6"/>,
        balanced: <path d="M5 12h14"/>,
        unfavorable: <path d="m3 8 6 6 4-4 8 8m-6 0h6v-6"/>,
        clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
        lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
        cards: <><rect x="7" y="4" width="12" height="16" rx="2"/><path d="M5 7H4v12a2 2 0 0 0 2 2h10"/></>,
        target: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/></>,
        blocked: <><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></>,
        warning: <><path d="m12 3 10 18H2z"/><path d="M12 9v5m0 3v1"/></>,
        wave: <path d="M2 15c4-9 7-9 11-3s6 5 9 1M2 20c4-5 7-5 11-2s6 3 9 0"/>,
        flag: <><path d="M5 22V3m0 1c6-5 10 5 15 0v11c-5 5-9-5-15 0"/></>,
    }
    return <svg className="r1-feedback-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind] || paths.wave}</svg>
}

export function EffectChip({ kind, children, tone }) {
    return <span className="r1-effect-chip" data-tone={tone}><FeedbackIcon kind={kind}/>{children}</span>
}

const cardEffects = {
    'Energy x2': ['energy', '+2', 'good'],
    'Lifeguard float': ['energy', 'Recover to 3', 'good'],
    'Big wave': ['energy', 'Up to −2', 'bad'],
    Sunburn: ['energy', '−1', 'bad'],
    Tsunami: ['energy', 'Up to −3', 'bad'],
    Stone: ['energy', 'Entry −1 · Once', 'bad'],
    Storm: ['energy', 'Entry −1', 'bad'],
    Cyclone: ['swirl', 'Random redirect'],
    Island: ['energy', 'Entry +2', 'good'],
    Jumping: ['shield', 'Ignore hazard', 'good'],
    Amulet: ['shield', 'Until next turn', 'good'],
    Change: ['move', 'Swap · ends turn', 'good'],
    'Hang loose': ['shield', 'Drop In only', 'good'],
    'Surf Current': ['move', '2 required steps', 'good'],
}
export const cardEffectKind = name => cardEffects[name]?.[0] || 'wave'

// A compact presentation of documented effects. Never used for legality or dispatch.
const visualLabels = {
    "details": "Details",
    "rival": "Rival",
    "self": "Your surfer",
    "hex": "Hex",
    "range": "{n} hexes",
    "place": "Place",
    "energy": "Energy",
    "upTo": "Up to {n}",
    "min": "Min. 1 left",
    "cap": "Max. {n}",
    "recover": "Recover to {n}",
    "fallen": "After falling",
    "entry": "On entry",
    "once": "Once",
    "redirect": "Random redirect",
    "ignore": "Ignore hazard",
    "swap": "Swap positions",
    "end": "Ends turn",
    "next": "Until next turn",
    "active": "While active",
    "blockDrop": "Blocks Drop In",
    "protect": "Protection",
    "steps": "2 moves",
    "movementUsed": "Uses movement",
    "block": "Blocks entry",
    "remove": "Remove hazard",
    "back": "Push back",
    "column": "Wave column",
    "freeMove": "Next move: no base cost",
    "full": "Full energy",
    "optional": "Optional",
    "round2": "Round 2+",
    "standing": "Standing rival",
    "unprotected": "Unprotected",
    "move": "Move",
    "beach": "Beach",
    "win": "Win",
    "diceExample": "Dice example",
    "noAttackerDie": "No attacker die",
    "noDefenderDie": "no defender die",
    "defenderLower": "defender",
    "diceTieLoss": "Tie — defender wins, Attacker −1",
    "diceDefenderLoss": "Defender −1",
    "diceAttackerLoss": "Attacker −1",
    "diceFreeTie": "Tie",
    "diceUnpaired": "Unpaired",
    "diceUnknown": "Outcome not recorded",
    "dicePlayer": "Player {n}",
    "diceEnergyLost": "{n} energy lost",
    "diceLost": "−{n} energy",
    "diceFell": "Fell!",
    "diceNoLoss": "No energy lost",
    "attacker": "Attacker",
    "defender": "Defender",
    "tie": "Ties: defender wins",
    "draw": "Draw a card",
    "hand": "Hand",
    "round": "Round order",
    "last": "Last standing",
    "fall": "Fall",
    "recovery": "Recovery",
    "or": "or",
    "free": "Free recovery",
    "noStanding": "No standing rivals",
    "noPlacement": "No valid placement",
    "noHazard": "No adjacent hazard",
    "noRival": "No rival within {n} hexes",
    "needEnergy": "Needs {n} energy",
    "recoverFirst": "Recover first",
    "protectedRivals": "Rivals protected",
    "finishMoves": "Finish movement first",
    "cardUsed": "Card phase closed",
    "matchFinished": "Match finished",
    "swapFirst": "Resolve position choice",
    "own": "Own",
    "target": "Target",
    "noLoss": "No extra loss",
    "clear": "Clear water",
    "fallRisk": "Fall risk",
    "safe": "Safe landing",
    "finish": "Finish",
    "oneHex": "1 hex",
    "hudEnergy": "Energy left",
    "hudHand": "Cards in hand",
    "hudOrder": "Turn order",
    "drawRule": "From round 2, draw one card at the start of your turn (up to {n} in hand).",
    "attackWhen": "From round 2, with at least {n} energy.",
    "attackWho": "Choose a standing, unprotected rival within {n} hexes.",
    "attackRoll": "The attacker chooses 1–{n} dice, keeping their last energy safe. The defender rolls up to {n}, limited by their energy.",
    "compare": "Compare highest dice first, then the next pair. Each loser loses 1 energy; unpaired dice do not count.",
    "pairLoss": "{side}: −1 energy",
    "totalLoss": "Result: both lose 1 energy.",
    "rangeUpTo": "Up to {n} hexes",
    "rangeOne": "1 hex away",
    "placeHex": "Place on a hex",
    "entryEnergy": "{n} energy on entry",
    "movementEnergy": "+1 energy per move",
    "thisTurn": "This turn",
    "removed": "Removed after first entry",
    "redirectEntry": "Redirects on entry",
    "energyFloor": "At least 1 energy remains",
    "energyChange": "Energy: {from} → {to}",
    "zeroFall": "At 0 energy, you fall.",
    "recoverChoice": "Choose one recovery option:",
    "ifInHand": "If you have the card",
    "useCard": "Use card",
    "available": "Available",
    "unavailable": "Unavailable"
}
export function visualText(key, values = {}) {
    const fallback = Object.entries(values).reduce((s,[k,v]) => s.replace('{'+k+'}',v),visualLabels[key])
    return intl.get('ui.visual.'+key, values).d(fallback)
}
export function VisualFact({ kind, label, values, tone, children }) {
    return <EffectChip kind={kind} tone={tone}>{label ? visualText(label,values) : children}</EffectChip>
}
export function VisualDetails({ children }) {
    return <details className="sk-visual-details"><summary className="sk-chevron-summary"><span>{visualText('details')}</span><Chevron/></summary><div>{children}</div></details>
}
// Keep edition-specific ranges in the authoritative engine queries. The other
// facts summarize the existing edition-aware descriptions, not a second engine.
export function visualCardFacts(G, name) {
    if (!G) return []
    const r1 = G.ruleset === 'R1'
    const cap = editionEnergyCap(G)
    const f = (kind,label,values,tone) => ({kind,label,values,tone})
    const amount = (n,tone) => ({kind:'energy',value:n,tone})
    const good = n => amount('+'+n,'good')
    const bad = n => amount('−'+n,'bad')
    const range = r1 ? (name === 'Change' ? CHANGE_RANGE : r1AttackRange(G,name) || r1PlacementRange(G,name) || (name === 'Jumping' ? 1 : 0)) : 0
    const reach = range ? [f('range',range===1?'rangeOne':'rangeUpTo',{n:range})] : []
    const self = f('target','self'), rival = f('target','rival')
    const max = f('energy','cap',{n:cap})
    const place = f('hex','placeHex')
    const entryEnergy = (n,tone) => f('energy','entryEnergy',{n},tone)
    const target = r1 && r1PlacementRange(G,name) ? [place,...reach] : [place]
    if (['Big wave','Sunburn','Tsunami'].includes(name)) {
        if (!r1 && name === 'Tsunami') return [f('range','column'),f('move','back',{},'bad')]
        const n = {'Big wave':2,Sunburn:1,Tsunami:3}[name]
        return [rival,...reach,r1 && n>1 ? f('energy','upTo',{n:'−'+n},'bad') : bad(n),...(r1 ? [f('shield','energyFloor')] : [])]
    }
    switch(name) {
        case 'Energy': case 'Energy x2': case 'Energy x3':
            return [self,good(name==='Energy'?1:name==='Energy x2'?2:3),max]
        case 'Coconut': return r1 && G.boardSize ? [self,f('energy','movementEnergy',{},'good'),f('clock','thisTurn'),max] : [self,f('energy','full',{},'good'),max]
        case 'Lifeguard float': case 'Swimming fin':
            return [f('warning','fallen'),f('energy','recover',{n:name==='Swimming fin'?1:r1?3:2},'good')]
        case 'Bottled water': return [self,f('move','freeMove',{},'good')]
        case 'Stone': return [...target,...(r1 ? [entryEnergy('−1','bad'),f('clock','removed')] : [f('blocked','block',{},'bad')])]
        case 'Storm': return [...target,entryEnergy('−1','bad')]
        case 'Shark': return [...target,entryEnergy('−2','bad')]
        case 'Island': return [...target,entryEnergy('+2','good'),max]
        case 'Cyclone': return [...target,f('swirl','redirectEntry')]
        case 'Jumping': return r1 ? [...reach,f('shield','ignore',{},'good'),f('move','movementUsed'),f('endTurn','end')] : [f('blocked','remove')]
        case 'Change': return [rival,...reach,f('move','swap'),...(r1?[f('shield','unprotected'),f('endTurn','end')]:[])]
        case 'Amulet': return [self,f('shield','protect',{},'good'),f('clock',r1?'next':'active')]
        case 'Hang loose': return [self,...(r1&&G.boardSize?[good(1),max]:[]),f('dropInShield','blockDrop',{},'good'),f('clock',r1?'next':'active')]
        case 'Surf Current': return [self,f('move','steps',{},'good'),f('move','movementUsed')]
        default: return []
    }
}
// Summaries of known engine reasons. Unrecognized or more specific reasons
// remain visible verbatim; never infer that an action is available.
export function visualReasonFact(reason) {
    const known = {
        'Attacks unlock in round 2.': ['clock','round2'],
        'Only usable after falling.': ['warning','fallen'],
        'Recover before playing this card.': ['warning','recoverFirst'],
        'Recover before attacking.': ['warning','recoverFirst'],
        'Energy already full (5/5).': ['energy','full'],
        'Your swap already used your movement.': ['move','movementUsed'],
        'Movement already used.': ['move','movementUsed'],
        'No unoccupied adjacent hazard.': ['range','noHazard'],
        'Nearby opponents are fallen or finished.': ['target','noStanding'],
        'Nearby standing opponents are protected by Amulet.': ['shield','protectedRivals'],
        'Nearby standing opponents are protected by Amulet or Hang Loose.': ['shield','protectedRivals'],
        'Complete Surf Current movement first.': ['move','finishMoves'],
        'Card phase is over.': ['cards','cardUsed'],
        'Play at most one card per turn.': ['cards','cardUsed'],
        'Match finished.': ['flag','matchFinished'],
        'Choose whether to swap positions first.': ['move','swapFirst'],
    }
    const match = /^No opponent within (\d+) hexes\.$/.exec(reason || '')
    if (match) return {kind:'range',label:'noRival',values:{n:Number(match[1])}}
    if (reason === 'Drop In requires at least 2 energy.') return {kind:'energy',label:'needEnergy',values:{n:2}}
    if (reason?.startsWith('No free obstacle-free course hex within ')) return {kind:'range',label:'noPlacement'}
    const fact = known[reason]
    return fact ? {kind:fact[0],label:fact[1]} : null
}
export function VisualReason({ reason }) {
    const fact = visualReasonFact(reason)
    if (!fact) return <span className="r1-blocked-reason"><FeedbackIcon kind="blocked"/>{reason}</span>
    return <details className="sk-visual-details sk-visual-reason">
        <summary title={reason}><VisualFact {...fact} tone="bad"/></summary><div>{reason}</div>
    </details>
}
export function VisualCardExplanation({ G, name, description, energyChange }) {
    const facts = visualCardFacts(G,name)
    if (!facts.length) return <p>{description}</p>
    return <div className="sk-visual-card-explanation">
        <CardEffects name={name} G={G} visual energyChange={energyChange}/>
        {description && <VisualDetails><p>{description}</p></VisualDetails>}
    </div>
}


export function CardEffects({ name, G = {}, visual = false, energyChange }) {
    if (visual) return <div className="r1-effect-row sk-visual-facts" data-card-effects={name}>
        {visualCardFacts(G,name).map(fact => energyChange && fact.kind==='energy' && (fact.label==='recover' || fact.value?.startsWith('+'))
            ? {kind:'energy',label:'energyChange',values:energyChange,tone:'good'} : fact).map((fact,i) => <VisualFact key={i} {...fact}>
            {fact.value != null && <>{fact.value}<span className="r1-sr-only"> {visualText('energy')}</span></>}
        </VisualFact>)}
    </div>
    const effect = cardEffects[name]
    const range = (name === 'Change' ? CHANGE_RANGE : r1AttackRange(G, name)) || r1PlacementRange(G, name) || (name === 'Jumping' ? 1 : 0)
    return <div className="r1-effect-row">
        {range > 0 && <EffectChip kind="range">{r1PlacementRange(G, name) ? 'Place: ' : ''}{range} {range === 1 ? 'hex' : 'hexes'}</EffectChip>}
        {effect && <EffectChip kind={effect[0]} tone={effect[2]}>{effect[1]}</EffectChip>}
        {G.boardSize && name === 'Hang loose' && <EffectChip kind="energy" tone="good">+1 energy</EffectChip>}
        {r1AttackRange(G, name) && <span className="r1-effect-note">Min. 1 energy</span>}
    </div>
}
export function HexEffects({ info, visual = false }) {
    const safe = info.entry.startsWith('Safe landing')
    const effects = { Shark: ['energy', '−2 energy', 'bad'], Stone: ['energy', '−1 · Once', 'bad'], Storm: ['energy', '−1 energy', 'bad'], Island: ['energy', '+2 energy', 'good'], Cyclone: ['swirl', 'Random redirect'], Beach: ['flag', 'Finish'] }
    const effect = info.edition === 'classic' && info.title === 'Stone' ? ['blocked', 'Blocks movement', 'bad'] :
        safe ? ['shield', 'Safe landing', 'good'] : effects[info.title]
    if (visual) {
        const labels = {Shark:'−2',Stone:'−1',Storm:'−1',Island:'+2'}
        return <div className="r1-effect-row sk-visual-facts">
            {safe ? <VisualFact kind="shield" label="safe" tone="good"/> :
                info.edition==='classic' && info.title==='Stone' ? <VisualFact kind="blocked" label="block" tone="bad"/> :
                info.title==='Cyclone' ? <VisualFact kind="swirl" label="redirect"/> :
                info.title==='Beach' ? <VisualFact kind="flag" label="finish"/> :
                labels[info.title] ? <><VisualFact kind="energy" tone={info.title==='Island'?'good':'bad'}>{labels[info.title]}<span className="r1-sr-only"> {visualText('energy')}</span></VisualFact>{info.title==='Stone' && <VisualFact kind="clock" label="once"/>}{info.title==='Island' && <VisualFact kind="energy" label="cap" values={{n:info.energyCap ?? editionEnergyCap({ruleset:info.edition==='classic'?undefined:'R1'})}}/>}</> :
                !info.occupant && <VisualFact kind="wave" label="clear"/>}
            {info.risk && <VisualFact kind="warning" label="fallRisk" tone="bad"/>}
        </div>
    }
    return <div className="r1-effect-row">
        {effect && <EffectChip kind={effect[0]} tone={effect[2]}>{effect[1]}</EffectChip>}
        {!effect && !info.occupant && <EffectChip kind="wave">Clear water</EffectChip>}
        {info.risk && <EffectChip kind="warning" tone="bad">Fall risk</EffectChip>}
    </div>
}

export function compactReason(reason) {
    if (!reason) return ''
    if (reason === 'Attacks unlock in round 2.') return 'Round 2 onward'
    if (reason === 'Only usable after falling.') return 'After a fall only'
    if (reason === 'No unoccupied adjacent hazard.') return 'No adjacent hazard'
    if (reason.startsWith('No free obstacle-free')) return 'No valid placement'
    if (reason.startsWith('Unprotected opponents in range')) return '1 energy · Drop In only'
    if (reason === 'Nearby standing opponents are protected by Amulet.') return 'Protected by Amulet'
    if (reason === 'Nearby opponents are fallen or finished.') return 'No standing targets'
    if (reason === 'Energy already full (5/5).') return 'Energy full'
    if (reason === 'Your swap already used your movement.') return 'Movement used'
    if (reason === 'Choose whether to swap positions first.') return 'Resolve swap first'
    if (reason === 'Recover before playing this card.') return 'Recover first'
    return reason
}
export function compactHexAction(info) {
    const action = info.action
    if (action.startsWith('Click to place')) return 'Place here'
    if (action.startsWith('Click to attempt Drop In')) return 'Drop In'
    if (action.startsWith('Click to use')) return 'Attack here'
    if (action === 'Click to move here.') return 'Move here'
    if (action === 'Click to jump here.') return 'Jump here'
    if (action.startsWith('Select this hex to move')) return 'Move here'
    if (action.startsWith('Select Drop In')) return 'Select Drop In'
    if (action === 'Outside placement range.') return 'Out of range'
    if (action === 'This hex is not available for movement now.') return 'Not reachable'
    if (action === 'Not a valid target for this attack.') return 'Invalid target'
    if (action === 'Only Drop In can finish this opponent.') return 'Drop In only'
    if (action === 'Movement already used; play a card or end turn.' || action === 'Movement already used; attack or end turn.') return 'Movement used'
    if (action === 'Choose whether to swap positions first.') return 'Resolve swap first'
    if (action === 'Confirm the selected card first.') return 'Confirm card first'
    return action
}
