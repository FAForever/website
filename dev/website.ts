import { serve } from '@hono/node-server'
import { createMock, type MockOptions } from './mock.ts'

interface Options extends Pick<MockOptions, 'live' | 'user'> {
    /** Cookies are kept apart by host, not by port. */
    host: string
    port: number
    mockPort: number
}

/** Starts the website together with its mocked services. */
export function startWebsite({ host, port, mockPort, live, user }: Options) {
    const mockUrl = `http://localhost:${mockPort}`
    Object.assign(process.env, {
        PORT: String(port),
        HOST: `http://${host}:${port}`,
        API_URL: mockUrl,
        OAUTH_URL: mockUrl,
        WP_URL: mockUrl,
        GITHUB_API_URL: mockUrl,
        YOUTUBE_URL: 'https://www.youtube.com',
        OAUTH_CLIENT_ID: 'mock',
        OAUTH_CLIENT_SECRET: 'mock',
        OAUTH_M2M_CLIENT_ID: 'mock',
        OAUTH_M2M_CLIENT_SECRET: 'mock',
        SESSION_SECRET_KEY: 'mock',
    })
    const mock = createMock({
        wordpressUrl: 'https://direct.faforever.com',
        live,
        user,
    })
    return new Promise<void>((resolve) =>
        serve({ fetch: mock.fetch, port: mockPort }, () =>
            resolve(import('../src/server.ts').then(() => {}))
        )
    )
}
