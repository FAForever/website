import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Config } from '../config.ts'
import {
    cookieOptions,
    fetchUser,
    flash,
    localPath,
    setSession,
    type Env,
} from '../http.ts'
import { messages, pickLocale } from '../i18n/index.ts'
import { FafApi, requestToken } from '../lib/faf-api.ts'

const LOGIN_COOKIE = 'faf_login'
const LOGIN_SECONDS = 15 * 60
const SCOPES = 'openid offline public_profile write_account_data'

/** What has to survive the round trip to the login page and back. */
interface LoginAttempt {
    state: string
    verifier: string
    returnTo: string
}

const same = (a: string, b: string) =>
    a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** OpenID Connect authorization code flow with PKCE, against Ory Hydra. */
export function authRoutes(config: Config) {
    const { oauth } = config
    const redirectUri = config.host + oauth.callbackPath

    return (
        new Hono<Env>()
            .get('/login', (c) => {
                const attempt: LoginAttempt = {
                    state: randomBytes(24).toString('base64url'),
                    verifier: randomBytes(32).toString('base64url'),
                    returnTo: localPath(c.req.query('return')),
                }
                setCookie(
                    c,
                    LOGIN_COOKIE,
                    c.var.services.sealer.seal(
                        LOGIN_COOKIE,
                        attempt,
                        LOGIN_SECONDS
                    ),
                    { ...cookieOptions(c), maxAge: LOGIN_SECONDS }
                )
                const url = new URL(`${oauth.publicUrl}/oauth2/auth`)
                url.search = new URLSearchParams({
                    response_type: 'code',
                    client_id: oauth.clientId,
                    redirect_uri: redirectUri,
                    scope: SCOPES,
                    state: attempt.state,
                    code_challenge: createHash('sha256')
                        .update(attempt.verifier)
                        .digest('base64url'),
                    code_challenge_method: 'S256',
                }).toString()
                c.header('cache-control', 'no-store')
                return c.redirect(url.href)
            })

            .get(oauth.callbackPath, async (c) => {
                const t = messages(pickLocale(c.req.header('accept-language')))
                const attempt = c.var.services.sealer.open<LoginAttempt>(
                    LOGIN_COOKIE,
                    getCookie(c, LOGIN_COOKIE)
                )
                deleteCookie(c, LOGIN_COOKIE, cookieOptions(c))

                const code = c.req.query('code')
                const state = c.req.query('state') ?? ''
                if (!attempt || !same(state, attempt.state) || !code) {
                    const cancelled = c.req.query('error') === 'access_denied'
                    flash(
                        c,
                        'error',
                        cancelled ? t.login.cancelled : t.login.failed
                    )
                    return c.redirect('/')
                }

                try {
                    const result = await requestToken(oauth, {
                        grant_type: 'authorization_code',
                        code,
                        redirect_uri: redirectUri,
                        code_verifier: attempt.verifier,
                        client_id: oauth.clientId,
                        client_secret: oauth.clientSecret,
                    })
                    const tokens = {
                        access: result.access_token,
                        refresh: result.refresh_token ?? '',
                    }
                    const api = new FafApi(config.apiUrl, {
                        token: async () => tokens.access,
                        renew: async () => {},
                    })
                    setSession(c, { user: await fetchUser(api), tokens })
                } catch (error) {
                    console.error('[login] failed', error)
                    flash(c, 'error', t.login.failed)
                    return c.redirect('/')
                }
                return c.redirect(attempt.returnTo)
            })

            .post('/logout', (c) => {
                const t = messages(pickLocale(c.req.header('accept-language')))
                setSession(c, undefined)
                flash(c, 'success', t.login.loggedOut)
                return c.redirect('/')
            })
            // The old address was a link. Logging out now takes a button press, so
            // that other sites cannot do it to our visitors.
            .get('/logout', (c) => c.redirect('/account'))
    )
}
