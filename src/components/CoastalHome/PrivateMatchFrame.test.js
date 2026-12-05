import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import PrivateMatchFrame from './PrivateMatchFrame'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
const t = (key, values) => intl.get('ui.home.' + key, values)
test.each(Object.keys(locales))('localized online status preserves the board and gates mutations in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    const onAbandon = jest.fn(), onLeave = jest.fn(), onBack = jest.fn(), onRefresh = jest.fn()
    const props = { t, viewerSeat: 0, currentPlayer: 1, controller: 'hard', botStatus: 'paused', onAbandon, onLeave, onBack, onRefresh }
    const { rerender } = render(<PrivateMatchFrame {...props} connected={false} errorCode="TEMPORARY_UNAVAILABLE"><div data-testid="board"/></PrivateMatchFrame>)
    const board = screen.getByTestId('board')
    expect(screen.getByRole('heading', { name: catalog['ui.home.privateMatch'] })).toBeInTheDocument()
    expect(screen.getByText(catalog['ui.home.matchBotPaused'])).toBeInTheDocument()
    expect(screen.getByRole('button', { name: catalog['ui.home.abandonMatch'] })).toBeDisabled()
    expect(screen.getByRole('button', { name: catalog['ui.home.leaveRoom'] })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.refreshMatch'] }))
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.backProfile'] }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onAbandon).not.toHaveBeenCalled()
    expect(onLeave).not.toHaveBeenCalled()
    rerender(<PrivateMatchFrame {...props} connected botStatus="thinking"><div data-testid="board"/></PrivateMatchFrame>)
    expect(screen.getByTestId('board')).toBe(board)
    expect(screen.getByText(t('matchBotPlaying', { controller: t('hard') }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.abandonMatch'] }))
    expect(onAbandon).toHaveBeenCalledTimes(1)
    rerender(<PrivateMatchFrame {...props} connected busy onAbandon={undefined} onLeave={undefined}/>)
    expect(screen.getByRole('heading', { name: catalog['ui.home.matchUnavailable'] })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: catalog['ui.home.abandonMatch'] })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: catalog['ui.home.refreshMatch'] })).toBeDisabled()
})
