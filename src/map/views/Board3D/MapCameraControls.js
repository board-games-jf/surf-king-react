import React, { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import useMediaQuery from '@mui/material/useMediaQuery'
import Chevron from '../../../components/Icons/Chevron'
import './MapCameraControls.css'

// A presentation-only disclosure: the WebGL scene and its state stay mounted.
export default function MapCameraControls({ scene, showIds, onToggleIds, viewToggle, mapTools }) {
    const compact = useMediaQuery('(max-width: 800px), (max-height: 520px) and (orientation: landscape)')
    const [override, setOverride] = useState(null)
    const expanded = mapTools ? mapTools.expanded : override ?? !compact
    const setExpanded = value => mapTools ? mapTools.onExpandedChange(value) : setOverride(value)
    const toolsId = useId()
    const toggle = useRef(null)
    const label = expanded ? 'Hide map controls' : 'Show map controls'

    const content = <div className="surf-camera-controls" role="group" aria-label="Camera controls"
        onKeyDown={event => {
            if (event.key === 'Escape' && expanded) {
                event.stopPropagation()
                setExpanded(false)
                toggle.current?.focus()
            }
        }}>
        <button ref={toggle} className="surf-camera-toggle" type="button" aria-expanded={expanded}
            aria-controls={toolsId} aria-label={label} title={label} onClick={() => setExpanded(!expanded)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>
            </svg>
            <Chevron direction={mapTools ? (expanded ? 'down' : 'up') : (expanded ? 'up' : 'down')}/>
        </button>
        <div id={toolsId} className="surf-camera-tools" hidden={!expanded}>
            {viewToggle}
            {scene && <><div className="surf-map-controls">
                <button type="button" aria-label="Reset view" title="Reset view" onClick={() => scene.current?.resetCamera()}>⌂</button>
                <button type="button" aria-label="Numbers" title="Show or hide hex numbers" aria-pressed={showIds} onClick={onToggleIds}>#</button>
                <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => scene.current?.zoom(1 / 1.25)}>+</button>
                <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => scene.current?.zoom(1.25)}>−</button>
            </div>
            <div className="surf-map-controls surf-orbit-controls" role="group" aria-label="3D camera orientation">
                <button type="button" aria-label="Rotate left" title="Rotate left" onClick={() => scene.current?.orbit(-Math.PI / 8, 0)}><Chevron direction="left"/></button>
                <button type="button" aria-label="Rotate right" title="Rotate right" onClick={() => scene.current?.orbit(Math.PI / 8, 0)}><Chevron direction="right"/></button>
                <button type="button" aria-label="Tilt toward horizon" title="Tilt toward horizon" onClick={() => scene.current?.orbit(0, Math.PI / 12)}><Chevron direction="up"/></button>
                <button type="button" aria-label="Tilt toward overhead" title="Tilt toward overhead" onClick={() => scene.current?.orbit(0, -Math.PI / 12)}><Chevron direction="down"/></button>
            </div></>}
        </div>
    </div>
    return mapTools ? (mapTools.host ? createPortal(content, mapTools.host) : null) : content
}
