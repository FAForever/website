import { createHash } from 'node:crypto'
import type { Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { getIronSession } from 'iron-session'
import type { Config } from '../config.ts'

/**
 * Opens an encrypted cookie. It is an empty object if the visitor has none, or
 * if it expired or was changed. Call `save()` or `destroy()` to send changes.
 */
export function openCookie<T extends object>(
    c: Context,
    config: Config,
    name: string,
    seconds: number
) {
    return getIronSession<T>(
        {
            read: (key) => getCookie(c, key),
            names: () => Object.keys(getCookie(c)),
            write: (key, value, { maxAge }) =>
                setCookie(c, key, value, { ...options(config), maxAge }),
        },
        {
            cookieName: name,
            // iron-session wants at least 32 characters. The name is included
            // so that one cookie cannot be passed off as another.
            password: createHash('sha256')
                .update(`${name}:${config.sessionSecret}`)
                .digest('hex'),
            ttl: seconds,
            cookieOptions: options(config),
            // Tokens of players with many roles do not fit into one cookie.
            chunk: true,
        }
    )
}

const options = (config: Config) =>
    ({
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: config.host.startsWith('https:'),
    }) as const
