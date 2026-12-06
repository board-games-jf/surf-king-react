import React from 'react'
import CloseButton from './CloseButton'

export default function PanelHeader({ title, onBack, backLabel, onClose, closeLabel }) {
    return (
        <div className="r1-panel-header">
            {onBack ? (
                <CloseButton className="r1-panel-header-action" icon="back" label={backLabel} onClick={onBack} />
            ) : (
                <span aria-hidden="true" />
            )}
            <strong>{title}</strong>
            {onClose ? (
                <CloseButton className="r1-panel-header-action" label={closeLabel} onClick={onClose} />
            ) : (
                <span aria-hidden="true" />
            )}
        </div>
    )
}
