import React from 'react'
import { Action, Notice } from '../Board/CoastalPrimitives'

// Adapter messages are an existing public contract. Translate known copy without
// changing adapter state, verification or the wording of unknown messages.
const messageKeys = {
    "Authentication could not be verified. Retry the session check; no replacement account will be created automatically.": "authVerificationFailed",
    "Original Guest identity could not be verified. Do not retry or create another account.": "authOriginalGuestBlocked",
    "Google linked to the original identity.": "authLinked",
    "Google could not be linked. It may already be associated with another account. Your Guest profile was retained.": "authLinkRejected",
    "Google not linked. Original Guest retained.": "authLinkNotCompleted",
    "Linking has not been confirmed. Close any outstanding consent page before cancelling.": "authLinkPending",
    "Unexpected identity after linking. No account conversion confirmed.": "authUnexpectedLink",
    "Google login could not be confirmed.": "authLoginBlocked",
    "Complete Google consent or close it before cancelling.": "authLoginPending",
    "Sign-in was cancelled or unsuccessful.": "authLoginCancelled",
    "Unexpected OAuth callback. Restart sign-in only after reviewing the session.": "authUnexpectedCallback",
    "Complete Google consent.": "authConsent"
}
export function identityMessage(t, message) {
    return Object.prototype.hasOwnProperty.call(messageKeys, message) ? t(messageKeys[message]) : message
}

export default function IdentityRecovery({ t, status, message, error, identity, busy, onCheck, onCancel, onBack }) {
    const canCancel = status === 'login-pending' || status === 'link-pending'
    const canCheck = ['error', 'blocked', 'link-pending', 'login-pending'].includes(status)
    return <section className="sk-next-auth-inline" aria-label={t('identityRecovery')}>
        <h2>{t('identityUnavailable')}</h2>
        {error && <Notice role="alert">{identityMessage(t, error)}</Notice>}
        {message && <Notice role={status === 'blocked' || status === 'error' ? 'alert' : 'status'}>{identityMessage(t, message)}</Notice>}
        {canCancel && <Action tone="secondary" disabled={busy} onClick={onCancel}>{t(status === 'login-pending' ? 'cancelSignIn' : 'cancelLink')}</Action>}
        {canCheck && <Action disabled={busy} onClick={onCheck}>{t('checkSession')}</Action>}
        <h2>{t('accountInfo')}</h2>
        <p>{t('accountInfoCopy')}</p>
        <p>{t('guestLimit')}</p>
        <p>{t('localNoAccount')}</p>
        {identity && <p>{t('authSignedInAs', { account: t(identity.isGuest ? 'guestAccount' : 'googleAccount') })}</p>}
        <Action tone="quiet" onClick={onBack}>{t('back')}</Action>
    </section>
}
