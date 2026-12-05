import React from 'react'
import intl from 'react-intl-universal'
import CoastalMatchSurface from '../../components/Board/CoastalMatchSurface'
import en from '../../../public/locales/en.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import { render, screen, fireEvent } from '@testing-library/react'
import DraftBoard from './DraftBoard'
import { BotHudContext } from '../../components/Board/BotHud'
import { setupStrategicDraftR1 } from '../../game/r1/SurfKingR1'
import { hexNumber } from '../../map/layout/hexNumber'

test('available positions use display numbers and send stable IDs; preview disables choice', () => {
    const G = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooseStart = jest.fn()
    const id = G.draft.available[0]
    const name = 'Hex ' + hexNumber(id, G.activeCellIds)
    const { rerender } = render(<DraftBoard G={G} moves={{ chooseStart }}/>)
    fireEvent.click(screen.getByRole('button', { name }))
    expect(chooseStart).toHaveBeenCalledWith(id)
    rerender(<DraftBoard G={G} moves={{ chooseStart }} readOnly/>)
    expect(screen.getByRole('button', { name })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name }))
    expect(chooseStart).toHaveBeenCalledTimes(1)
})

test('draft integrates bot status and controls without claiming live bots are history previews', () => {
    const G = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooser = G.draft.remainingPlayers[0]
    const controllers = ['human', 'human', 'human']
    controllers[chooser] = 'hard'
    const togglePaused = jest.fn()
    render(<BotHudContext.Provider value={{ activePlayerId: chooser, status: 'Thinking...', paused: false, fast: false, togglePaused }}>
        <DraftBoard G={G} moves={{ chooseStart: jest.fn() }} controllers={controllers} readOnly preview={false}/>
    </BotHudContext.Provider>)
    expect(screen.getByRole('status')).toHaveTextContent('Thinking...')
    expect(screen.queryByText(/Historical preview/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Hex / })[0]).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Pause bots' }))
    expect(togglePaused).toHaveBeenCalledTimes(1)
})

const locales = { en, fr, es, 'pt-PT': ptPT, 'pt-BR': ptBR }
test.each([2, 3, 4, 5, 6, 7])('current draft retains legal start IDs for %i players', async numPlayers => {
    await intl.init({ currentLocale: 'en', locales })
    const G = setupStrategicDraftR1({ numPlayers, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooseStart = jest.fn()
    const { rerender } = render(<CoastalMatchSurface theme="dark"><DraftBoard G={G} moves={{ chooseStart }}/></CoastalMatchSurface>)
    const name = 'Hex ' + hexNumber(G.draft.available[0], G.activeCellIds)
    const target = screen.getByRole('button', { name })
    expect(target).toHaveClass('sk-next-action')
    expect(screen.getAllByRole('button', { name: /^Hex / })).toHaveLength(G.draft.available.length)
    expect(screen.getByRole('status')).toHaveTextContent('Player ' + (G.draft.remainingPlayers[0] + 1))
    fireEvent.click(target)
    expect(chooseStart).toHaveBeenCalledWith(G.draft.available[0])
    rerender(<CoastalMatchSurface theme="light"><DraftBoard G={G} moves={{ chooseStart }} readOnly/></CoastalMatchSurface>)
    expect(screen.getByRole('button', { name })).toBeDisabled()
    expect(screen.getByText('Historical preview · Read only')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name }))
    expect(chooseStart).toHaveBeenCalledTimes(1)
})
test.each(Object.keys(locales))('draft current labels and paused bot controls are translated in %s', async locale => {
    await intl.init({ currentLocale: locale, locales })
    const catalog = locales[locale]
    for (const key of Object.keys(en).filter(key => key.startsWith('ui.local.draft'))) {
        expect(catalog[key]).toBeTruthy()
        expect((catalog[key].match(/\{\w+\}/g) || []).sort()).toEqual((en[key].match(/\{\w+\}/g) || []).sort())
    }
    const G = setupStrategicDraftR1({ numPlayers: 3, random: { Number: () => 0, Shuffle: a => a.slice() } })
    const chooser = G.draft.remainingPlayers[0]
    const controllers = Array.from({ length: 3 }, (_, id) => id === chooser ? 'hard' : 'human')
    const chooseStart = jest.fn(), togglePaused = jest.fn()
    render(<CoastalMatchSurface locale={locale}><BotHudContext.Provider value={{ activePlayerId: chooser, status: 'Paused', paused: true, togglePaused }}>
        <DraftBoard G={G} moves={{ chooseStart }} controllers={controllers} readOnly preview={false}/>
    </BotHudContext.Provider></CoastalMatchSurface>)
    expect(screen.getByRole('heading', { name: catalog['ui.local.draft'] })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(catalog['ui.local.draftPaused'])
    const name = catalog['ui.local.draftHex'].replace('{number}', hexNumber(G.draft.available[0], G.activeCellIds))
    expect(screen.getByRole('button', { name })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: catalog['ui.local.draftResumeBots'] }))
    expect(togglePaused).toHaveBeenCalledTimes(1)
    expect(chooseStart).not.toHaveBeenCalled()
    await intl.init({ currentLocale: 'en', locales })
})
