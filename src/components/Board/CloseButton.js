import React, { useEffect, useState } from 'react'
import './CloseButton.css'

export default function CloseButton({ className = '', label, onClick, disabled = false, icon = 'close', ariaExpanded, ariaControls, ariaDescribedBy }) {
    const [touchPressed, setTouchPressed] = useState(false)
    const release = () => setTouchPressed(false)
    useEffect(() => { if (disabled) setTouchPressed(false) }, [disabled])
    return (
        <button type="button" className={`r1-close-button ${className}`} aria-label={label} aria-expanded={ariaExpanded} aria-controls={ariaControls} aria-describedby={ariaDescribedBy} title={label} disabled={disabled} onClick={onClick}
            data-touch-pressed={(!disabled && touchPressed) || undefined}
            onPointerDown={event => { if (!disabled && event.pointerType === "touch") setTouchPressed(true) }}
            onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onPointerLeave={release} onBlur={release}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
                <path d={icon === 'back' ? 'M19 12H5m6-6-6 6 6 6' : icon === 'minimize' ? 'M6 12h12' : icon === 'expand' ? 'M6 12h12M12 6v12' : 'm6 6 12 12M18 6 6 18'} />
            </svg>
        </button>
    )
}
