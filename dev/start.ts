/**
 * `npm run dev:mock`: the website with mocked services. News and content
 * creators are the real ones, as FAF's WordPress is public. The leaderboards are
 * samples from 2023.
 */
import { serve } from '@hono/node-server'
import { createMock } from './mock.ts'

const PORT = process.env.PORT ?? '3000'
const MOCK_PORT = 3010
const mockUrl = `http://localhost:${MOCK_PORT}`

Object.assign(process.env, {
    PORT,
    HOST: `http://localhost:${PORT}`,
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

const mock = createMock({ wordpressUrl: 'https://direct.faforever.com' })
serve({ fetch: mock.fetch, port: MOCK_PORT }, () => import('../src/server.ts'))
