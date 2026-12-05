import React from 'react'
import { resolveCardArt, resolveCardTone, freeActionCard } from './r1CardArt'
import CardCategoryIcon from './CardCategoryIcon'
import { FeedbackIcon } from './r1FeedbackVisuals'
import cardBack from '../../assets/cards/r1/cardback-full.webp'

// One visual identity, independent of deck membership or action permissions.
export default function R1Card({ name, variant = 'full', side = 'front', interactive = false, className = '', description, energy, energyPlacement = 'bottom', energyDisplay = 'number', children, ...props }) {
    const back = side === 'back'
    const tone = back ? undefined : resolveCardTone(name)
    const artwork = back ? cardBack : resolveCardArt(name)
    const artKey = !back && name === freeActionCard ? 'recovery' : undefined
    if (variant === 'thumbnail') {
        return <img className={'r1-card-thumbnail ' + className} src={artwork} alt={back ? 'Card back' : ''} draggable={false} {...props} />
    }
    const Tag = interactive ? 'button' : 'div'
    // The reverse never renders the hidden name, family, effect or face art.
    if (back) {
        return <Tag {...props} type={interactive ? 'button' : undefined}
            aria-label="Card back" data-card-side="back" data-card-variant={variant}
            className={((variant === 'compact' ? 'sk-card-compact' : 'r1-card-view') + ' sk-card-back ' + className).trim()}>
            <img className="sk-card-back-art" src={artwork} alt="" draggable={false}/>
        </Tag>
    }
    const family = tone && <span className="sk-card-family" data-family={tone} aria-hidden="true"><CardCategoryIcon tone={tone}/></span>
    if (variant === 'compact') {
        const bottom = energy != null && energyPlacement === 'bottom'
        const bolts = energyDisplay === 'bolts' && Number.isInteger(energy) && energy > 0 && energy <= 3
        const effect = energy != null && <span className="sk-recovery-energy" data-energy-display={bolts ? 'bolts' : undefined}>
            {bolts ? Array.from({length: energy}, (_, index) => <FeedbackIcon key={index} kind="energy"/>) : <><FeedbackIcon kind="energy"/>{energy > 0 ? '+' : ''}{energy}</>}
        </span>
        return <Tag {...props} type={interactive ? 'button' : undefined}
            aria-label={props['aria-label'] || name}
            className={('sk-card-compact ' + className).trim()} data-card-variant="compact" data-card-tone={tone} data-card-art={artKey}
            data-energy-placement={energy != null ? (bottom ? 'bottom' : 'top') : undefined} data-energy-display={bolts ? 'bolts' : undefined}>
            {energy != null && !bottom ? <span className="sk-compact-card-header" aria-hidden="true">
                {family}{effect}
            </span> : family}
            <span className="sk-recovery-art" aria-hidden="true">
                <R1Card name={name} variant="thumbnail" className="sk-recovery-card-art"/>
            </span>
            {bottom && <span className="sk-compact-card-footer" aria-hidden="true">{effect}</span>}
            {children}
            {description && <span className="r1-sr-only">{description}</span>}
        </Tag>
    }
    return (
        <Tag {...props} type={interactive ? 'button' : undefined}
            className={('r1-card-view ' + className).trim()} data-card-tone={tone} data-card-art={artKey}>
            {children}
            <img className="r1-card-art" src={artwork} alt="" draggable={false} />
            {family}
            <strong>{name}</strong>
            {description && <span className="r1-sr-only">{description}</span>}
        </Tag>
    )
}
