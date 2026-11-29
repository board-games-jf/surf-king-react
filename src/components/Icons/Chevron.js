import React from 'react'
import './Chevron.css'

export const CHEVRON_ROTATION = { down: 0, up: 180, left: 90, right: -90 }

// One shape, stroke, size and rotation convention for every directional disclosure.
export default function Chevron({ direction = 'down', className = '' }) {
    const rotation = CHEVRON_ROTATION[direction] ?? 0
    return <svg className={['sk-chevron', className].filter(Boolean).join(' ')}
        data-direction={direction} width="16" height="16" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        aria-hidden="true" focusable="false">
        <path d="M6 9l6 6 6-6" transform={'rotate(' + rotation + ' 12 12)'}/>
    </svg>
}
