import type { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { send, setSession, type Env } from '../http.ts'
import type { Messages } from '../i18n/index.ts'
import { Unavailable } from '../lib/cached.ts'
import { ApiError, SessionExpired } from '../lib/faf-api.ts'
import { button } from '../views/components.ts'
import { messagePage } from '../views/pages.ts'
import { createView } from '../views/view.ts'

/**
 * What to tell the visitor about a failed change. The FAF API explains what is
 * wrong with a request; everything else is our problem and gets logged.
 */
export function errorText(error: unknown, t: Messages): string {
    if (error instanceof SessionExpired) throw error
    if (error instanceof ApiError) {
        const details = error.errors.flatMap((e) => e.detail ?? e.title ?? [])
        if (details.length) return details.join(' ')
    }
    console.error('[action] failed', error)
    return t.common.unknownError
}

const wantsJson = (path: string) => path.endsWith('.json')

export function handleErrors(app: Hono<Env>) {
    app.notFound((c) => {
        if (wantsJson(c.req.path)) return c.json({ error: 'Not found' }, 404)
        const view = createView(c)
        const t = view.t.errors
        return send(
            c,
            messagePage(
                view,
                t.notFoundTitle,
                t.notFoundText,
                button(t.home, '/')
            ),
            404
        )
    })

    app.onError((error, c) => {
        if (error instanceof SessionExpired) {
            setSession(c, undefined)
            const login = `/login?return=${encodeURIComponent(c.req.path)}`
            if (c.req.method === 'GET') {
                const { search } = new URL(c.req.url)
                return c.redirect(login + encodeURIComponent(search))
            }
            const view = createView(c)
            const t = view.t.login
            return send(
                c,
                messagePage(
                    view,
                    t.expiredTitle,
                    t.expiredText,
                    button(t.action, '/login')
                ),
                401
            )
        }

        const view = createView(c)
        const t = view.t.errors
        const home = button(t.home, '/')
        if (error instanceof HTTPException && error.status === 403)
            return send(
                c,
                messagePage(view, t.forbiddenTitle, t.forbiddenText, home),
                403
            )

        console.error(`[error] ${c.req.method} ${c.req.path}`, error)
        const upstream =
            error instanceof Unavailable ||
            error instanceof ApiError ||
            // Thrown by fetch() when a server cannot be reached in time.
            (error instanceof Error && error.name === 'TimeoutError') ||
            (error instanceof TypeError && error.message === 'fetch failed')
        if (wantsJson(c.req.path))
            return c.json(
                { error: upstream ? 'timeout reached' : 'unexpected error' },
                upstream ? 503 : 500
            )
        return upstream
            ? send(
                  c,
                  messagePage(
                      view,
                      t.unavailableTitle,
                      t.unavailableText,
                      home
                  ),
                  503
              )
            : send(c, messagePage(view, t.failedTitle, t.failedText, home), 500)
    })
}
