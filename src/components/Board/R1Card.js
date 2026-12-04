import React from 'react'
import { resolveCardArt, cardTone } from './r1CardArt'
import CardCategoryIcon from './CardCategoryIcon'

// Shared face for interactive and read-only cards; contextual panels use its thumbnail.
export default function R1Card({ name, variant = 'full', interactive = false, className = '', description, children, ...props }) {
    if (variant === 'thumbnail') {
        return <img className={'r1-card-thumbnail ' + className} src={resolveCardArt(name)} alt="" draggable={false} {...props} />
    }
    const Tag = interactive ? 'button' : 'div'
    return (
        <Tag {...props} type={interactive ? 'button' : undefined}
            className={('r1-card-view ' + className).trim()} data-card-tone={cardTone[name]}>
            {children}
            <img className="r1-card-art" src={resolveCardArt(name)} alt="" draggable={false} />
            {cardTone[name] && <span className="sk-card-family" data-family={cardTone[name]} aria-hidden="true"><CardCategoryIcon tone={cardTone[name]}/></span>}
            <strong>{name}</strong>
            {description && <span className="r1-sr-only">{description}</span>}
        </Tag>
    )
}
