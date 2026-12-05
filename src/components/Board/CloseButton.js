import React from 'react'
import './CloseButton.css'

export default function CloseButton({ className = '', label, onClick, disabled = false }) {
    return (
        <button type="button" className={`r1-close-button ${className}`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
                <path d="m6 6 12 12M18 6 6 18" />
            </svg>
        </button>
    )
}
