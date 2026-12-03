import React, { useEffect, useRef, useState } from 'react'
import Popover from '@mui/material/Popover'
import Chevron from '../../components/Icons/Chevron'
import { BOT_LEVELS, botLabel } from '../../game/bots/controllers'
import { PLAYER_BOARD_COLORS } from '../../constants/playerBoardColors'
import { visibleControllerCount, visibleControllerOptions } from './controllerCarouselLayout'

const choices = ['human', ...BOT_LEVELS]

export function ControllerIcon({ level }) {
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

// Controlled responsive chooser. Width changes never change the selected controller.
export function ControllerCarousel({ value, onChange, text, disabled = false, botsOnly = false, label }) {
    const options = botsOnly ? BOT_LEVELS : choices
    const index = Math.max(0, options.indexOf(value))
    const previous = options[(index + options.length - 1) % options.length]
    const next = options[(index + 1) % options.length]
    const name = level => text ? text(level) : botLabel(level)
    const describe = (key, level) => text ? text(key, { controller: name(level) }) : (key === 'previousController' ? 'Previous: ' : 'Next: ') + name(level)
    const root = useRef(null)
    const [width, setWidth] = useState(0)
    useEffect(() => {
        const node = root.current
        if (!node) return
        const update = () => setWidth(node.clientWidth)
        update()
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', update)
            return () => window.removeEventListener('resize', update)
        }
        const observer = new ResizeObserver(update)
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    const count = visibleControllerCount(width, options.length)
    const visible = visibleControllerOptions(options, value, count)
    const compact = count < options.length
    return <div ref={root} className="sk-controller-carousel" role="group" aria-label={label} data-controller={value} data-visible-count={count} data-compact={compact}>
        {compact && <button type="button" className="sk-controller-step" disabled={disabled} aria-label={describe('previousController', previous)} title={describe('previousController', previous)} onClick={() => onChange(previous)}><Chevron direction="left"/></button>}
        <div className="sk-controller-visible" style={{ '--sk-controller-count': count }}>
            {visible.map(level => <button key={level} type="button" className="sk-controller-option" aria-pressed={value === level} disabled={disabled} onClick={() => { if (level !== value) onChange(level) }}>
                <ControllerIcon level={level}/><span>{name(level)}</span>
            </button>)}
        </div>
        {compact && <button type="button" className="sk-controller-step" disabled={disabled} aria-label={describe('nextController', next)} title={describe('nextController', next)} onClick={() => onChange(next)}><Chevron direction="right"/></button>}
        <span className="sk-controller-announcement" aria-live="polite">{name(value)}</span>
    </div>
}

const shortLabel = level => botLabel(level).replace(' bot', '')

export default function PlayerControllerPicker({ participants, onChange, onPreset, lockFirst = false, botsOnly = false, text, popoverContainer, variant = 'popover' }) {
    const label = (key, values, fallback) => text ? text(key, values) : fallback
    const controllerLabel = level => label(level, undefined, botLabel(level))
    const displayLabel = level => text ? controllerLabel(level) : shortLabel(level)
    const playerName = id => label('player', { number: id + 1 }, 'Player ' + (id + 1))
    const [active, setActive] = useState(null)
    const close = () => setActive(null)
    const selected = active && participants[active.id]
    const applyPreset = preset => { close(); onPreset(preset) }
    return <section className="sk-setup-bots" aria-label={label("participants", undefined, "Player controllers")}>
        <div className="sk-controller-header">
            <h2>{label("participants", undefined, "Players")}</h2>
            <div className="sk-controller-presets" role="group" aria-label={label("presets", undefined, "Player presets")}>
                {!botsOnly && <button type="button" onClick={() => applyPreset('human')}><ControllerIcon level="human"/> {label("allHumans", undefined, "All Human")}</button>}
                <button type="button" onClick={() => applyPreset('hard')}><ControllerIcon level="hard"/> {label("allBots", undefined, "vs AI")}</button>
            </div>
        </div>
        <div className="sk-setup-controller-grid" data-variant={variant}>
            {participants.map((value, id) => <div key={id} role="group" aria-label={playerName(id)}>
                {variant === 'carousel' && !(lockFirst && id === 0) ? <div className="sk-controller-carousel-seat" style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[id] }}><span className="sk-controller-number" aria-hidden="true">{id + 1}</span><ControllerCarousel value={value} text={text} label={playerName(id)} botsOnly={botsOnly} onChange={level => onChange(id, level)}/></div> :
                <button type="button" className="sk-controller-seat" style={{ '--sk-seat-color': PLAYER_BOARD_COLORS[id] }}
                    disabled={lockFirst && id === 0}
                    aria-label={lockFirst && id === 0 ? label('yourSeat', undefined, 'Your seat: Human') : label('controllerChange', { controller: controllerLabel(value) }, 'Change controller: ' + botLabel(value))} aria-haspopup={lockFirst && id === 0 ? undefined : 'dialog'}
                    aria-expanded={Boolean(selected && active.id === id)}
                    onClick={event => setActive({ id, anchor: event.currentTarget })}>
                    <span className="sk-controller-number" aria-hidden="true">{id + 1}</span>
                    <ControllerIcon level={value}/>
                    <span className="sk-controller-label">{displayLabel(value)}</span>
                    {!(lockFirst && id === 0) && <Chevron className="sk-controller-chevron" direction={selected && active.id === id ? 'up' : 'down'}/>}
                </button>}
            </div>)}
        </div>
        <Popover open={Boolean(selected)} anchorEl={active?.anchor} onClose={close} container={popoverContainer}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            transformOrigin={{ vertical: 'top', horizontal: 'center' }}
            transitionDuration={0}
            PaperProps={{ className: 'sk-controller-popover' + (text ? ' sk-next-controller-popover' : ''), role: 'dialog', 'aria-modal': true, 'aria-label': label('controllerOptions', undefined, 'Player controller options') }}>
            {selected && <div className="sk-controller-popup-content">
                <strong>{playerName(active.id)}</strong>
                <div className="sk-controller-choices" role="group" aria-label={label('chooseController', { number: active.id + 1 }, 'Choose controller for Player ' + (active.id + 1))}>
                    {(botsOnly ? BOT_LEVELS : choices).map(level => <button key={level} type="button" aria-label={controllerLabel(level)}
                        aria-pressed={selected === level}
                        onClick={() => { onChange(active.id, level); close() }}>
                        <ControllerIcon level={level}/>
                        <span>{displayLabel(level)}</span>
                    </button>)}
                </div>
            </div>}
        </Popover>
    </section>
}
