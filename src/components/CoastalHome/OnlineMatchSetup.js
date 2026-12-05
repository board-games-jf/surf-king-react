import React, { useState } from 'react'
import { Action } from '../Board/CoastalPrimitives'
import PlayerControllerPicker from '../../pages/LocalPage/PlayerControllerPicker'
import { BOT_LEVELS, isBot } from '../../game/bots/controllers'
import '../../pages/LocalPage/MatchSetup.css'

// The same production controller picker and controller IDs are used in this review.
export default function OnlineMatchSetup({ t, onBack, onSubmit, disabled = false, backDisabled = false }) {
    const [numPlayers, setNumPlayers] = useState(4)
    const [controllers, setControllers] = useState(() => ['human', ...Array(6).fill('hard')])
    const participants = controllers.slice(0, numPlayers)
    const solo = participants.slice(1).every(isBot)
    return <section className="sk-next-match-setup" aria-label={t('newGame')}>
        <h2>{t('newGame')}</h2>
        <div className="sk-next-count">
            <strong>{t('playerCount')}</strong>
            <div className="sk-next-count-options" role="group" aria-label={t('playerCount')}>
                {[2, 3, 4, 5, 6, 7].map(count => <Action key={count} tone="secondary" aria-pressed={count === numPlayers} onClick={() => setNumPlayers(count)}>{count}</Action>)}
            </div>
        </div>
        <PlayerControllerPicker participants={participants} lockFirst text={t} variant="carousel"
            onPreset={preset => setControllers(previous => previous.map((level, id) => id === 0 ? 'human' : id >= numPlayers ? level : preset === 'human' ? 'human' : isBot(level) ? level : 'hard'))}
            onChange={(id, value) => {
                if (id === 0 || !['human', ...BOT_LEVELS].includes(value)) return
                setControllers(previous => previous.map((level, index) => index === id ? value : level))
            }}/>
        <Action disabled={disabled} onClick={() => onSubmit({ numPlayers, ruleset: 'adaptive', positions: 'random', controllers: participants })}>{t(solo ? 'startGame' : 'createRoom')}</Action>
        <Action tone="quiet" disabled={backDisabled} onClick={onBack}>{t('cancel')}</Action>
    </section>
}

