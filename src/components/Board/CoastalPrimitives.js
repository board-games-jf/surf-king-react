import React from 'react'
import './CoastalTheme.css'
import './CoastalPrimitives.css'

export function Action({ tone = 'primary', children, className = '', ...props }) {
    return <button type="button" className={['sk-next-action', 'sk-next-action--' + tone, className].filter(Boolean).join(' ')} {...props}>{children}</button>
}
export function HeaderAction({ icon: Icon, label, compact = false, ...props }) {
    return <Action tone="secondary" className={'sk-next-header-action' + (compact ? ' sk-next-header-action--icon' : '')} aria-label={label} title={label} {...props}>
        <Icon aria-hidden="true" focusable="false" className="sk-next-header-icon"/>
        {!compact && <span className="sk-next-header-label">{label}</span>}
    </Action>
}
export function Panel({ children, className = '' }) {
    return <section className={'sk-next-panel ' + className}>{children}</section>
}
export function TextField({ label, ...inputProps }) {
    return <label className="sk-next-field">{label}<input {...inputProps}/></label>
}
export function Notice({ as: Element = 'div', children, ...props }) {
    return <Element className="sk-next-notice" {...props}>{children}</Element>
}
export function StatusBadge({ alert = false, children, ...props }) {
    return <span className={'sk-next-chip' + (alert ? ' sk-next-chip--alert' : '')} {...props}>{children}</span>
}
