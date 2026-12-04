import React from 'react'
import { resolveCardArt, resolveCardTone } from './r1CardArt'
import CardCategoryIcon from './CardCategoryIcon'
import { FeedbackIcon } from './r1FeedbackVisuals'

// One visual identity, independent of deck membership or action permissions.
export default function R1Card({ name, variant = 'full', interactive = false, className = '', description, energy, children, ...props }) {
    const tone = resolveCardTone(name)
    if (variant === 'thumbnail') {
        return <img className={'r1-card-thumbnail ' + className} src={resolveCardArt(name)} alt="" draggable={false} {...props} />
    }
    const Tag = interactive ? 'button' : 'div'
    if (variant === 'compact') {
        return <Tag {...props} type={interactive ? 'button' : undefined}
            aria-label={props['aria-label'] || name}
            className={('sk-card-compact ' + className).trim()} data-card-variant="compact" data-card-tone={tone}>
            <span className="sk-recovery-art" aria-hidden="true">
                <R1Card name={name} variant="thumbnail" className="sk-recovery-card-art"/>
            </span>
            {energy != null && <span className="sk-recovery-energy" aria-hidden="true"><FeedbackIcon kind="energy"/>{energy > 0 ? '+' : ''}{energy}</span>}
            {children}
            {description && <span className="r1-sr-only">{description}</span>}
        </Tag>
    }
    return (
        <Tag {...props} type={interactive ? 'button' : undefined}
            className={('r1-card-view ' + className).trim()} data-card-tone={tone}>
            {children}
            <img className="r1-card-art" src={resolveCardArt(name)} alt="" draggable={false} />
            {tone && <span className="sk-card-family" data-family={tone} aria-hidden="true"><CardCategoryIcon tone={tone}/></span>}
            <strong>{name}</strong>
            {description && <span className="r1-sr-only">{description}</span>}
        </Tag>
    )
}
