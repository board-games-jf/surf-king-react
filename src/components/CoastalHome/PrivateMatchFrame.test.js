import React from 'react'
import intl from 'react-intl-universal'
import { fireEvent, render, screen } from '@testing-library/react'
import PrivateMatchFrame from './PrivateMatchFrame'
import MatchUtilities from '../Board/MatchUtilities'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

const locales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
const t = (key, values) => intl.get('ui.home.' + key, values)
test.each(Object.keys(locales))('localized unavailable status gates mutations in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    const onAbandon = jest.fn(), onLeave = jest.fn(), onBack = jest.fn(), onRefresh = jest.fn()
    const props = { t, viewerSeat: 0, currentPlayer: 1, controller: 'hard', botStatus: 'paused', onAbandon, onLeave, onBack, onRefresh }
    const { rerender } = render(<PrivateMatchFrame {...props} connected={false} errorCode="TEMPORARY_UNAVAILABLE"/>)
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
    rerender(<PrivateMatchFrame {...props} connected botStatus="thinking"/>)
    expect(screen.getByText(t('matchBotPlaying', { controller: t('hard') }))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.home.abandonMatch'] }))
    expect(onAbandon).toHaveBeenCalledTimes(1)
    rerender(<PrivateMatchFrame {...props} connected busy onAbandon={undefined} onLeave={undefined}/>)
    expect(screen.getByRole('heading', { name: catalog['ui.home.matchUnavailable'] })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: catalog['ui.home.abandonMatch'] })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: catalog['ui.home.refreshMatch'] })).toBeDisabled()
})

test('live board uses existing settings instead of external chrome and keeps actions capability scoped', async () => {
    await intl.init({ currentLocale: 'en', locales })
    const onBack = jest.fn(), onRefresh = jest.fn(), onAbandon = jest.fn()
    const props = { t, viewerSeat: 0, currentPlayer: 0, connected: true, onBack, onRefresh, onAbandon }
    const board = <div data-testid="live-board"><MatchUtilities G={{}}/></div>
    const { container, rerender } = render(<PrivateMatchFrame {...props}>{board}</PrivateMatchFrame>)
    expect(container.querySelector('.sk-online-match-status, .sk-online-match-navigation')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Refresh match' })).not.toBeInTheDocument()
    const original = screen.getByTestId('live-board')
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('You are Player 1 · Your turn')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh match' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back to online profile' }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
    rerender(<PrivateMatchFrame {...props} connected={false}>{board}</PrivateMatchFrame>)
    expect(screen.getByTestId('live-board')).toBe(original)
    expect(screen.getByRole('button', { name: 'Abandon match' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Refresh match' })).toBeEnabled()
    rerender(<PrivateMatchFrame {...props} busy>{board}</PrivateMatchFrame>)
    expect(screen.getByRole('button', { name: 'Refresh match' })).toBeDisabled()
    rerender(<PrivateMatchFrame {...props} onAbandon={undefined}>{board}</PrivateMatchFrame>)
    expect(screen.queryByRole('button', { name: 'Abandon match' })).not.toBeInTheDocument()
    expect(onAbandon).not.toHaveBeenCalled()
})
