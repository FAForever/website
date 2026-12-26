import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Html } from './views/html.ts'
import { FafApi, SessionExpired, type Tokens } from './lib/faf-api.ts'
import type { Services } from './services.ts'

export interface User {
    id: number
    name: string
    clan: { id: number; membershipId: number; tag: string; name: string } | null
}
export interface Session {
    user: User
    tokens: Tokens
}
export interface Flash {
    kind: 'success' | 'error'
    text: string
}

export interface Env {
    Variables: {
        services: Services
        session: Session | undefined
        /** Set when the session cookie has to be written again. */
        sessionChanged: boolean
    }
}
export type Ctx = Context<Env>

const SESSION_COOKIE = 'faf_session'
const SESSION_SECONDS = 14 * 24 * 60 * 60
const FLASH_COOKIE = 'faf_flash'
// Browsers limit a cookie to 4096 bytes, and tokens of players with many roles
// can exceed that, so the session is spread over as many cookies as needed.
const CHUNK_SIZE = 3500
const MAX_CHUNKS = 5

export const cookieOptions = (c: Ctx) =>
    ({
        path: '/',
        httpOnly: true,
        sameSite: 'Lax',
        secure: c.var.services.config.host.startsWith('https:'),
    }) as const

const chunkName = (index: number) => `${SESSION_COOKIE}.${index}`

function writeSession(c: Ctx) {
    const { session, services } = c.var
    const sealed = session
        ? services.sealer.seal(SESSION_COOKIE, session, SESSION_SECONDS)
        : ''
    for (let i = 0; i < MAX_CHUNKS; i++) {
        const chunk = sealed.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
        if (chunk)
            setCookie(c, chunkName(i), chunk, {
                ...cookieOptions(c),
                maxAge: SESSION_SECONDS,
            })
        else if (getCookie(c, chunkName(i)) !== undefined)
            deleteCookie(c, chunkName(i), cookieOptions(c))
    }
}

export const sessions = (services: Services): MiddlewareHandler<Env> =>
    async function sessions(c, next) {
        let sealed = ''
        for (let i = 0; i < MAX_CHUNKS; i++)
            sealed += getCookie(c, chunkName(i)) ?? ''

        c.set('services', services)
        c.set('sessionChanged', false)
        c.set('session', services.sealer.open<Session>(SESSION_COOKIE, sealed))
        await next()
        if (c.var.sessionChanged) writeSession(c)
    }

export function setSession(c: Ctx, session: Session | undefined) {
    c.set('session', session)
    c.set('sessionChanged', true)
}

/** The FAF API in the name of the logged-in visitor. */
export function userApi(c: Ctx): FafApi {
    const current = () => {
        if (!c.var.session) throw new SessionExpired()
        return c.var.session
    }
    return new FafApi(c.var.services.config.apiUrl, {
        token: async () => current().tokens.access,
        renew: async () => {
            const session = current()
            const tokens = await c.var.services.renewTokens(session.tokens)
            setSession(c, { ...session, tokens })
        },
    })
}

export async function fetchUser(api: FafApi): Promise<User> {
    const { data } = await api.get<{ data: { attributes: any } }>('/me')
    const { userId, userName, clan } = data.attributes
    return {
        id: Number(userId),
        name: userName,
        clan: clan
            ? {
                  id: Number(clan.id),
                  membershipId: Number(clan.membershipId),
                  tag: clan.tag,
                  name: clan.name,
              }
            : null,
    }
}

/** Reads the visitor's clan again; it may have changed somewhere else. */
export async function reloadUser(c: Ctx): Promise<User> {
    const user = await fetchUser(userApi(c))
    // Read the session only now: the request may have renewed its tokens.
    setSession(c, { ...c.var.session!, user })
    return user
}

/** The logged-in visitor. Only for routes behind `requireLogin`. */
export const currentUser = (c: Ctx): User => {
    if (!c.var.session) throw new SessionExpired()
    return c.var.session.user
}

export const requireLogin: MiddlewareHandler<Env> = async (c, next) => {
    if (!c.var.session) throw new SessionExpired()
    await next()
}

/** Accepts only paths on this site, so /login cannot redirect elsewhere. */
export function localPath(path: string | undefined, fallback = '/'): string {
    if (!path?.startsWith('/')) return fallback
    const base = 'http://local'
    const url = URL.parse(path, base)
    return url?.origin === base ? url.pathname + url.search : fallback
}

/** Shows a message on the next page the visitor sees. */
export function flash(c: Ctx, kind: Flash['kind'], text: string) {
    const sealed = c.var.services.sealer.seal(FLASH_COOKIE, { kind, text }, 300)
    setCookie(c, FLASH_COOKIE, sealed, { ...cookieOptions(c), maxAge: 300 })
}

export function takeFlash(c: Ctx): Flash | undefined {
    const sealed = getCookie(c, FLASH_COOKIE)
    if (sealed === undefined) return undefined
    deleteCookie(c, FLASH_COOKIE, cookieOptions(c))
    return c.var.services.sealer.open<Flash>(FLASH_COOKIE, sealed)
}

export async function send(
    c: Ctx,
    body: Html,
    status: 200 | 401 | 403 | 404 | 422 | 500 | 502 | 503 = 200
) {
    c.header('cache-control', 'private, no-cache')
    return c.html(await body, status)
}

/** Form fields as trimmed strings; files and repeated fields are ignored. */
export async function readForm<K extends string>(
    c: Ctx,
    ...names: K[]
): Promise<Record<K, string>> {
    const body = await c.req.parseBody()
    return Object.fromEntries(
        names.map((name) => {
            const value = body[name]
            return [name, typeof value === 'string' ? value : '']
        })
    ) as Record<K, string>
}
