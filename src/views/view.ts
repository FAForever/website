import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Config } from '../config.ts'
import { takeFlash, type Ctx, type Flash, type User } from '../http.ts'
import {
    messages,
    pickLocale,
    type Locale,
    type Messages,
} from '../i18n/index.ts'

export const PUBLIC_DIR = join(import.meta.dirname, '../../public')

/** What every page needs to know about the current request. */
export interface View {
    t: Messages
    locale: Locale
    config: Config
    user: User | undefined
    path: string
    flash: Flash | undefined
    asset(path: string): string
}

const hashes = new Map<string, string>()

/** Adds a hash of the file, so browsers can keep it until it changes. */
function versioned(path: string, production: boolean): string {
    // During development a file may change at any time.
    let hash = production ? hashes.get(path) : undefined
    if (!hash) {
        hash = createHash('sha256')
            .update(readFileSync(join(PUBLIC_DIR, path)))
            .digest('base64url')
            .slice(0, 10)
        hashes.set(path, hash)
    }
    return `${path}?v=${hash}`
}

export function createView(c: Ctx): View {
    const { config } = c.var.services
    const locale = pickLocale(c.req.header('accept-language'))
    return {
        t: messages(locale),
        locale,
        config,
        user: c.var.session?.user,
        path: c.req.path,
        flash: takeFlash(c),
        asset: (path) => versioned(path, config.production),
    }
}

export const formatNumber = (v: View, value: number) =>
    new Intl.NumberFormat(v.locale).format(value)

export const formatDate = (v: View, value: string | undefined) => {
    const date = new Date(value ?? NaN)
    return Number.isNaN(date.getTime())
        ? v.t.common.notAvailable
        : new Intl.DateTimeFormat(v.locale, {
              dateStyle: 'medium',
              timeZone: 'UTC',
          }).format(date)
}
