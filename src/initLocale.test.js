import axios from 'axios'
import en from '../public/locales/en.json'
import ptPT from '../public/locales/ptPT.json'
import ptBR from '../public/locales/ptBR.json'
import fr from '../public/locales/fr.json'
import es from '../public/locales/es.json'
import intl from 'react-intl-universal'
import initLocale, { normalizeLocale, preferredLocale, SUPPORTED_LOCALES } from './initLocale'
import { localeKey, themeKey, storePreference, preferredTheme } from './appPreferences'

jest.mock('axios')
jest.mock('react-intl-universal', () => ({ init: jest.fn(), determineLocale: jest.fn() }))

beforeEach(() => {
    localStorage.removeItem(localeKey)
    localStorage.removeItem(themeKey)
    jest.clearAllMocks()
    axios.get.mockResolvedValue({ data: { hello: 'Hello' } })
    intl.init.mockResolvedValue(undefined)
    intl.determineLocale.mockReturnValue('fr-FR')
})

test.each(Object.entries(SUPPORTED_LOCALES))('loads %s using the existing %s catalog', async (locale, file) => {
    expect(await initLocale(locale)).toBe(locale)
    expect(axios.get).toHaveBeenCalledWith((process.env.PUBLIC_URL || '') + '/locales/' + file + '.json')
    expect(intl.init).toHaveBeenCalledWith({ currentLocale: locale, locales: { [locale]: { hello: 'Hello' } } })
})

test('preserves legacy Portuguese identifiers and persisted preferences', () => {
    expect(normalizeLocale('ptBR')).toBe('pt-BR')
    expect(normalizeLocale('pt_PT')).toBe('pt-PT')
    expect(normalizeLocale('de')).toBeNull()
    expect(preferredLocale()).toBe('fr')
    storePreference(localeKey, 'es')
    storePreference(themeKey, 'dark')
    expect(preferredLocale()).toBe('es')
    expect(preferredTheme()).toBe('dark')
})

test('a failed catalog request does not initialize a new locale', async () => {
    axios.get.mockRejectedValueOnce(new Error('unavailable'))
    await expect(initLocale('es')).rejects.toThrow('unavailable')
    expect(intl.init).not.toHaveBeenCalled()
})

test('missing legacy messages fall back to English without overriding translated messages', async () => {
    axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith('/en.json')
        ? { hello: 'Hello', legacy: 'Go home' } : { hello: 'Bonjour' } }))
    await initLocale('fr')
    expect(intl.init).toHaveBeenCalledWith({ currentLocale: 'fr', locales: { fr: { hello: 'Bonjour', legacy: 'Go home' } } })
})

test.each([['en',en,'Sunset'],['pt-PT',ptPT,'Pôr do sol'],['pt-BR',ptBR,'Pôr do sol'],['fr',fr,'Coucher de soleil'],['es',es,'Atardecer']])('Home and match use the same localized theme labels (%s)', (locale,catalog,label) => {
    expect(catalog['ui.home.dark']).toBe(label)
    expect(catalog['ui.match.dark']).toBe(label)
    expect(catalog['ui.home.light']).toBe(catalog['ui.match.light'])
    storePreference(themeKey,'dark')
    expect(preferredTheme()).toBe('dark')
})
