import React from 'react'
import { BOT_LEVELS, botLabel } from '../../game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'

const choices = ['human', ...BOT_LEVELS]

function ControllerIcon({ level }) {
    const strength = BOT_LEVELS.indexOf(level) + 1
    return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {level === 'human' ? <>
            <circle cx="16" cy="10" r="4.5"/>
            <path d="M6 27v-3a10 10 0 0 1 20 0v3Z"/>
        </> : <>
            <path d="M16 3v3M13 3h6"/>
            <rect x="5" y="7" width="22" height="16" rx="5"/>
            <path d="M2.5 12v6M29.5 12v6M13 18h6"/>
            <circle cx="11" cy="13" r="1" fill="currentColor"/>
            <circle cx="21" cy="13" r="1" fill="currentColor"/>
            {[0, 1, 2].map(i => <rect key={i} x={9 + i * 5} y={30 - (i + 1) * 2} width="3" height={(i + 1) * 2}
                rx=".5" fill={i < strength ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth=".8" opacity={i < strength ? 1 : .35}/>)}
        </>}
    </svg>
}

export default function PlayerControllerPicker({ participants, onChange }) {
    return <section className="sk-setup-bots" aria-label="Player controllers">
        <h2>Players</h2>
        <div className="sk-setup-controller-grid">
            {participants.map((value, id) => <div key={id} className="sk-controller-seat"
                role="group" aria-label={'Player ' + (id + 1)}
                style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[id] }}>
                <div className="sk-controller-identity"><span className="sk-controller-number" aria-hidden="true">{id + 1}</span>
                    <strong>Player {id + 1}</strong></div>
                <div className="sk-controller-choices">
                    {choices.map(level => <button key={level} type="button" aria-label={botLabel(level)}
                        aria-pressed={value === level} data-level={level} onClick={() => onChange(id, level)}>
                        <ControllerIcon level={level}/>
                        <span>{level === 'human' ? 'Human' : botLabel(level).replace(' bot', '')}</span>
                    </button>)}
                </div>
            </div>)}
        </div>
    </section>
}
