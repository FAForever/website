import { serve } from '@hono/node-server'
import type { AddressInfo } from 'node:net'
import { createMock } from '../dev/mock.ts'
import { createApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { createServices } from '../src/services.ts'

export const HOST = 'http://localhost:3000'

/** The complete website, talking to the mocked FAF services. */
export async function startWebsite(env: NodeJS.ProcessEnv = {}) {
    const server = serve({ fetch: createMock().fetch, port: 0 })
    await new Promise((resolve) => server.once('listening', resolve))
    const mockUrl = `http://localhost:${(server.address() as AddressInfo).port}`
    const services = createServices(
        loadConfig({
            HOST,
            API_URL: mockUrl,
            OAUTH_URL: mockUrl,
            WP_URL: mockUrl,
            GITHUB_API_URL: mockUrl,
            YOUTUBE_URL: mockUrl,
            OAUTH_CLIENT_ID: 'test',
            OAUTH_CLIENT_SECRET: 'test',
            OAUTH_M2M_CLIENT_ID: 'test',
            OAUTH_M2M_CLIENT_SECRET: 'test',
            SESSION_SECRET_KEY: 'test',
            ...env,
        })
    )
    const app = createApp(services)
    return {
        mockUrl,
        visitor: () => new Visitor((request) => app.fetch(request)),
        stop: () => server.close(),
    }
}

/** A browser reduced to its cookies. */
export class Visitor {
    readonly #cookies = new Map<string, string>()
    readonly #fetch: (request: Request) => Response | Promise<Response>

    constructor(fetch: (request: Request) => Response | Promise<Response>) {
        this.#fetch = fetch
    }

    async #send(path: string, init: RequestInit): Promise<Response> {
        const headers = new Headers(init.headers)
        headers.set(
            'cookie',
            [...this.#cookies]
                .map(([name, value]) => `${name}=${value}`)
                .join('; ')
        )
        const response = await this.#fetch(
            new Request(new URL(path, HOST), { ...init, headers })
        )
        for (const cookie of response.headers.getSetCookie()) {
            const [, name = '', value = ''] =
                /^([^=]+)=([^;]*)/.exec(cookie) ?? []
            if (value) this.#cookies.set(name, value)
            else this.#cookies.delete(name)
        }
        return response
    }

    get(path: string) {
        return this.#send(path, {})
    }

    post(path: string, form: Record<string, string> = {}, origin = HOST) {
        return this.#send(path, {
            method: 'POST',
            headers: { origin },
            body: new URLSearchParams(form),
        })
    }

    async login(returnTo = '/account') {
        const start = await this.get(
            `/login?return=${encodeURIComponent(returnTo)}`
        )
        const hydra = await fetch(start.headers.get('location')!, {
            redirect: 'manual',
        })
        return this.get(hydra.headers.get('location')!)
    }
}
