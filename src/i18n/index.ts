import { en } from './en.ts'

/** Every catalog has exactly the keys of the English one. */
export type Messages = typeof en

/** To add a language: copy en.ts, translate it, and register it here. */
const CATALOGS: Record<string, Messages> = { en }
export type Locale = string

/** Picks the first language the visitor prefers and the site speaks. */
export function pickLocale(acceptLanguage: string | undefined): Locale {
    const preferred = (acceptLanguage ?? '')
        .split(',')
        .map((part) => {
            const [tag = '', ...parameters] = part.trim().split(';')
            const q = parameters.find((p) => p.trim().startsWith('q='))
            return {
                language: tag.split('-')[0]!.toLowerCase(),
                weight: q ? Number(q.trim().slice(2)) : 1,
            }
        })
        .sort((a, b) => b.weight - a.weight)
        .find(({ language }) => Object.hasOwn(CATALOGS, language))
    return preferred?.language ?? 'en'
}

export const messages = (locale: Locale): Messages => CATALOGS[locale] ?? en
