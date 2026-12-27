import { Hono } from 'hono'
import {
    authorizationCodeGrant,
    buildAuthorizationUrl,
    calculatePKCECodeChallenge,
    randomPKCECodeVerifier,
    randomState,
} from 'openid-client'
import type { Config } from '../config.ts'
import {
    fetchUser,
    flash,
    localPath,
    setSession,
    type Ctx,
    type Env,
} from '../http.ts'
import { messages, pickLocale } from '../i18n/index.ts'
import { openCookie } from '../lib/cookies.ts'
import { FafApi } from '../lib/faf-api.ts'
import { hydra } from '../lib/oidc.ts'

const LOGIN_SECONDS = 15 * 60
const SCOPES = 'openid offline public_profile write_account_data'

/** What has to survive the round trip to the login page and back. */
interface LoginAttempt {
    state: string
    verifier: string
    returnTo: string
}

/** OpenID Connect authorization code flow with PKCE, against Ory Hydra. */
export function authRoutes(config: Config) {
    const { oauth } = config
    const redirectUri = config.host + oauth.callbackPath
    const client = hydra(oauth, oauth)
    const loginCookie = (c: Ctx) =>
        openCookie<LoginAttempt>(c, config, 'faf_login', LOGIN_SECONDS)

    return (
        new Hono<Env>()
            .get('/login', async (c) => {
                const attempt = {
                    state: randomState(),
                    verifier: randomPKCECodeVerifier(),
                    returnTo: localPath(c.req.query('return')),
                }
                await Object.assign(await loginCookie(c), attempt).save()

                const url = buildAuthorizationUrl(client, {
                    redirect_uri: redirectUri,
                    scope: SCOPES,
                    state: attempt.state,
                    code_challenge: await calculatePKCECodeChallenge(
                        attempt.verifier
                    ),
                    code_challenge_method: 'S256',
                })
                c.header('cache-control', 'no-store')
                return c.redirect(url.href)
            })

            .get(oauth.callbackPath, async (c) => {
                const t = messages(pickLocale(c.req.header('accept-language')))
                const cookie = await loginCookie(c)
                const { state, verifier, returnTo } = cookie
                cookie.destroy()

                if (!state || !verifier || c.req.query('error')) {
                    const cancelled = c.req.query('error') === 'access_denied'
                    flash(
                        c,
                        'error',
                        cancelled ? t.login.cancelled : t.login.failed
                    )
                    return c.redirect('/')
                }

                try {
                    // The public address, which a proxy may have hidden.
                    const { search } = new URL(c.req.url)
                    const result = await authorizationCodeGrant(
                        client,
                        new URL(redirectUri + search),
                        { expectedState: state, pkceCodeVerifier: verifier }
                    )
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
                return c.redirect(localPath(returnTo))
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
