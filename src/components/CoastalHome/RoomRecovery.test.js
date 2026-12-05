import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import RoomRecovery, { RoomErrorNotice } from './RoomRecovery'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
const t = key => intl.get('ui.home.' + key)
const codes = ["ROOM_NOT_FOUND","ROOM_FULL","ALREADY_IN_ROOM","NICKNAME_IN_USE","INVALID_NICKNAME","STALE_REVISION","FORBIDDEN","UNAUTHENTICATED","RATE_LIMITED","TEMPORARY_UNAVAILABLE","NOT_READY","MATCH_UNAVAILABLE","INVALID_ACTION","COMMAND_CONFLICT"]

test.each(Object.keys(locales))('room recovery and all public errors are localized in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    const onBack = jest.fn(), onRefresh = jest.fn()
    const { rerender } = render(<RoomRecovery t={t} busy onBack={onBack} onRefresh={onRefresh}/>)
    expect(screen.getByRole('status')).toHaveTextContent(catalog['ui.home.checkingRooms'])
    expect(screen.getByRole('button', { name: catalog['ui.home.refreshRoom'] })).toBeDisabled()
    rerender(<RoomRecovery t={t} loaded errorCode="TEMPORARY_UNAVAILABLE" onBack={onBack} onRefresh={onRefresh}/>)
    expect(screen.getByRole('status')).toHaveTextContent(catalog['ui.home.reconnecting'])
    expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.home.roomError.TEMPORARY_UNAVAILABLE'])
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.refreshRoom'] }))
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.backProfile'] }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
    rerender(<RoomRecovery t={t} connected loaded onBack={onBack} onRefresh={onRefresh}/>)
    expect(screen.getByRole('status')).toHaveTextContent(catalog['ui.home.noActiveMatch'])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    for (const code of codes) {
        rerender(<RoomErrorNotice t={t} code={code}/>)
        expect(catalog['ui.home.roomError.' + code]).toBeTruthy()
        expect(screen.getByRole('alert')).toHaveTextContent(catalog['ui.home.roomError.' + code])
    }
})
