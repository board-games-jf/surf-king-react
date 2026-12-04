import React from 'react'
import { FeedbackIcon } from './r1FeedbackVisuals'
import cardBack from '../../assets/cards/r1/cardback-full.webp'

// The same hand affordance is used while acting and while inspecting a
// private hand. The decorative artwork never reveals card identities.
export default function HandInventoryIcon({ readOnly = false }) {
    return <span className={'sk-hand-inventory-icon' + (readOnly ? '' : ' r1-hand-toggle-icon')} aria-hidden="true">
        <FeedbackIcon kind="cards"/>
        <img className="sk-hand-inventory-art" src={cardBack} alt="" draggable={false} hidden/>
    </span>
}
