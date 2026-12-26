/**
 * `npm run dev:live`: like dev:mock, but with the real leaderboards, leagues and clans.
 * The FAF API only answers players who are logged in, so this asks you to log
 * in to FAF in your browser. The tokens stay in the memory of this process, and
 * are only used to read rankings, clans and your name. Everything else is still mocked:
 * changes to your account or clan never reach FAF.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { MockMembership } from './mock.ts'
import { startWebsite } from './website.ts'

const {
    LIVE_OAUTH_URL = 'https://hydra.faforever.com',
    LIVE_API_URL = 'https://api.faforever.com',
    // The public client of the FAForever Rust client. It has no secret.
    LIVE_CLIENT_ID = '03c2132b-b5f8-4cbd-9901-499e83700f45',
} = process.env
const HOST = '127.0.0.1'
const PORT = 3001
const MOCK_PORT = 3012
const LOGIN_PORT = 3011
const LOGIN_URL = `http://${HOST}:${LOGIN_PORT}`

let tokens: { access: string; refresh?: string; expires: number }
let renewal: Promise<void> | undefined

async function requestTokens(parameters: Record<string, string>) {
    const response = await fetch(`${LIVE_OAUTH_URL}/oauth2/token`, {
        method: 'POST',
        body: new URLSearchParams({ client_id: LIVE_CLIENT_ID, ...parameters }),
        signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`Login failed with ${response.status}`)
    const result = (await response.json()) as {
        access_token: string
        refresh_token?: string
        expires_in: number
    }
    tokens = {
        access: result.access_token,
        refresh: result.refresh_token,
        expires: Date.now() + (result.expires_in - 60) * 1000,
    }
}

async function accessToken() {
    if (tokens.expires < Date.now() && tokens.refresh) {
        renewal ??= requestTokens({
            grant_type: 'refresh_token',
            refresh_token: tokens.refresh,
        }).finally(() => {
            renewal = undefined
        })
        await renewal
    }
    return tokens.access
}

async function fetchUser() {
    const response = await fetch(`${LIVE_API_URL}/me`, {
        headers: { authorization: `Bearer ${await accessToken()}` },
        signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`/me answered ${response.status}`)
    const { data } = (await response.json()) as {
        data: {
            attributes: {
                userId: number
                userName: string
                clan?: MockMembership | null
            }
        }
    }
    const { userId, userName, clan } = data.attributes
    return { id: String(userId), name: userName, clan: clan ?? undefined }
}

const state = randomBytes(16).toString('base64url')
const verifier = randomBytes(32).toString('base64url')
const authorizeUrl = `${LIVE_OAUTH_URL}/oauth2/auth?${new URLSearchParams({
    response_type: 'code',
    client_id: LIVE_CLIENT_ID,
    redirect_uri: LOGIN_URL,
    scope: 'openid offline public_profile',
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
})}`

let started: Promise<void> | undefined
const start = async (code: string) => {
    await requestTokens({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: LOGIN_URL,
    })
    await startWebsite({
        host: HOST,
        port: PORT,
        mockPort: MOCK_PORT,
        live: { url: LIVE_API_URL, token: accessToken },
        user: await fetchUser(),
    })
}

createServer(async (request, response) => {
    const redirect = (location: string) =>
        response.writeHead(302, { location }).end()
    const fail = (message: string) =>
        response
            .writeHead(400, { 'content-type': 'text/plain' })
            .end(`${message}\nOpen ${LOGIN_URL} to try again.`)

    const url = new URL(request.url ?? '/', LOGIN_URL)
    if (url.pathname !== '/') return response.writeHead(404).end()
    const { searchParams: query } = url
    if (query.has('error'))
        return fail(query.get('error_description') ?? 'The login was refused.')
    const code = query.get('code')
    if (code && !started) {
        if (query.get('state') !== state) return fail('Unknown login.')
        started = start(code)
    }
    if (!started) return redirect(authorizeUrl)
    try {
        await started
        redirect(`http://${HOST}:${PORT}/login?return=/leaderboards`)
    } catch (error) {
        started = undefined
        console.error(error)
        fail('The login did not work.')
    }
}).listen(LOGIN_PORT, HOST, () =>
    console.log(`Open ${LOGIN_URL} and log in to FAF`)
)
