import type { Context, MiddlewareHandler } from 'hono'
import type { Html } from './views/html.ts'
import { openCookie } from './lib/cookies.ts'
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
        /** The message for this page. */
        flash: Flash | undefined
        /** The message for the next page, or null once this one was shown. */
        nextFlash: Flash | null | undefined
    }
}
export type Ctx = Context<Env>

const SESSION_COOKIE = 'faf_session'
const SESSION_SECONDS = 14 * 24 * 60 * 60
const FLASH_COOKIE = 'faf_flash'
const FLASH_SECONDS = 5 * 60

/** Reads the visitor's cookies and writes them again if they changed. */
export const sessions = (services: Services): MiddlewareHandler<Env> =>
    async function sessions(c, next) {
        const { config } = services
        const session = await openCookie<Session>(
            c,
            config,
            SESSION_COOKIE,
            SESSION_SECONDS
        )
        const flash = await openCookie<Flash>(
            c,
            config,
            FLASH_COOKIE,
            FLASH_SECONDS
        )
        const { user, tokens } = session
        const { kind, text } = flash

        c.set('services', services)
        c.set('session', user && tokens && { user, tokens })
        c.set('sessionChanged', false)
        c.set('flash', kind && text ? { kind, text } : undefined)
        await next()

        if (c.var.sessionChanged) {
            if (c.var.session)
                await Object.assign(session, c.var.session).save()
            else session.destroy()
        }
        if (c.var.nextFlash) await Object.assign(flash, c.var.nextFlash).save()
        else if (c.var.nextFlash === null) flash.destroy()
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
    c.set('nextFlash', { kind, text })
}

export function takeFlash(c: Ctx): Flash | undefined {
    if (c.var.flash && !c.var.nextFlash) c.set('nextFlash', null)
    return c.var.flash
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
