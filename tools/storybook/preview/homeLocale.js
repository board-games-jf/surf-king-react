import intl from 'react-intl-universal'
import en from '../../../public/locales/en.json'
import ptPT from '../../../public/locales/ptPT.json'
import ptBR from '../../../public/locales/ptBR.json'
import fr from '../../../public/locales/fr.json'
import es from '../../../public/locales/es.json'

export const homeLocales = { en, 'pt-PT': ptPT, 'pt-BR': ptBR, fr, es }
export const localeOptions = [['en', 'English'], ['pt-PT', 'Português (Portugal)'], ['pt-BR', 'Português (Brasil)'], ['fr', 'Français'], ['es', 'Español']]
export const initializeHomeLocale = locale => intl.init({ currentLocale: locale, locales: homeLocales })
export const homeText = (key, values) => intl.get('ui.home.' + key, values).d(en['ui.home.' + key])
export const englishHomeText = key => en['ui.home.' + key]
