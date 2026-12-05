import axios from 'axios'
import intl from 'react-intl-universal'
import { localeKey, readPreference } from './appPreferences'

export const SUPPORTED_LOCALES = { en: 'en', 'pt-PT': 'ptPT', 'pt-BR': 'ptBR', fr: 'fr', es: 'es' }

export function normalizeLocale(value) {
    const code = typeof value === 'string' ? value.toLowerCase().replace(/_/g, '-') : ''
    if (code === 'ptbr' || code === 'pt-br') return 'pt-BR'
    if (code === 'ptpt' || code === 'pt' || code === 'pt-pt') return 'pt-PT'
    const language = code.split('-')[0]
    return ['en', 'fr', 'es'].includes(language) ? language : null
}

export function preferredLocale() {
    return normalizeLocale(readPreference(localeKey)) ||
        normalizeLocale(intl.determineLocale({ cookieLocaleKey: 'lang' })) ||
        (typeof navigator !== 'undefined' && Array.from(navigator.languages || []).map(normalizeLocale).find(Boolean)) || 'en'
}

export default async function initLocale(requested = preferredLocale()) {
    const currentLocale = normalizeLocale(requested) || 'en'
    const { data } = await axios.get((process.env.PUBLIC_URL || '') + '/locales/' + SUPPORTED_LOCALES[currentLocale] + '.json')
    await intl.init({ currentLocale, locales: { [currentLocale]: data } })
    return currentLocale
}
