import React from 'react'
import { FeedbackIcon } from './r1FeedbackVisuals'

// Newly received and unavailable indicators are independent.
export default function R1CardBadges({ isNew = false, blocked = false }) {
    return <>
        {isNew && <span className="r1-new-card-badge">New</span>}
        {blocked && <span className="r1-card-unavailable-icon" aria-hidden="true">
            <FeedbackIcon kind="blocked" />
        </span>}
    </>
}
