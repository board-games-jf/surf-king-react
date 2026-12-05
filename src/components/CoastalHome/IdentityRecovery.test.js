import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import IdentityRecovery, { identityMessage } from './IdentityRecovery'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
const t = (key, values) => intl.get('ui.home.' + key, values)
const blocked = 'Original Guest identity could not be verified. Do not retry or create another account.'
test.each(Object.keys(locales))('blocked recovery is localized and has no account creation in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    const onCheck = jest.fn(), onCancel = jest.fn()
    const { rerender } = render(<IdentityRecovery t={t} status="blocked" message={blocked} busy onCheck={onCheck} onCancel={onCancel}/>)
    expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.home.authOriginalGuestBlocked'])
    expect(screen.getByRole('button', { name: catalog['ui.home.checkSession'] })).toBeDisabled()
    expect(screen.queryByRole('button', { name: catalog['ui.home.google'] })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: catalog['ui.home.guest'] })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: catalog['ui.home.cancelSignIn'] })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: catalog['ui.home.cancelLink'] })).not.toBeInTheDocument()
    rerender(<IdentityRecovery t={t} status="blocked" message={blocked} onCheck={onCheck} onCancel={onCancel}/>)
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.checkSession'] }))
    expect(onCheck).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
    expect(identityMessage(t, 'Unknown adapter message.')).toBe('Unknown adapter message.')
})
