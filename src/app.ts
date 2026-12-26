import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { compress } from 'hono/compress'
import { csrf } from 'hono/csrf'
import { secureHeaders } from 'hono/secure-headers'
import { sessions, type Env } from './http.ts'
import { accountRoutes } from './routes/account.ts'
import { authRoutes } from './routes/auth.ts'
import { clanRoutes } from './routes/clans.ts'
import { dataRoutes } from './routes/data.ts'
import { handleErrors } from './routes/errors.ts'
import { leaderboardRoutes } from './routes/leaderboards.ts'
import { newsRoutes } from './routes/news.ts'
import { pageRoutes } from './routes/pages.ts'
import type { Services } from './services.ts'
import { PUBLIC_DIR } from './views/view.ts'

export function createApp(services: Services) {
    const { config } = services
    const app = new Hono<Env>()
    handleErrors(app)

    app.get('/healthz', (c) => c.text('ok'))

    // The bare domain and the old clans subdomain also lead here. Cookies and
    // the check for foreign forms only work on the one public address.
    const aliases = [config.baseDomain, `clans.${config.baseDomain}`]
    app.get('*', async (c, next) => {
        const { host, pathname, search } = new URL(c.req.url)
        if (!aliases.includes(host) || config.host.endsWith(`//${host}`))
            return next()
        return c.redirect(config.host + pathname + search, 301)
    })

    app.use(
        secureHeaders({
            contentSecurityPolicy: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", 'https://plausible.io'],
                connectSrc: ["'self'", 'https://plausible.io'],
                // News articles from WordPress use inline styles and videos.
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'https:', 'data:'],
                frameSrc: [
                    'https://www.youtube.com',
                    'https://www.youtube-nocookie.com',
                    'https://player.twitch.tv',
                ],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"],
                frameAncestors: ["'self'"],
            },
            referrerPolicy: 'strict-origin-when-cross-origin',
            // Images and data files may be used by the wiki, forum and client.
            crossOriginResourcePolicy: false,
            strictTransportSecurity: config.host.startsWith('https:')
                ? 'max-age=15552000'
                : false,
        })
    )
    app.use(compress())

    const files = serveStatic({
        root: PUBLIC_DIR,
        onFound: (path, c) => {
            // Files requested with a hash of their content never change.
            const seconds = c.req.query('v')
                ? 'max-age=31536000, immutable'
                : /[\\/]fonts[\\/]/.test(path)
                  ? 'max-age=2592000'
                  : 'max-age=14400'
            c.header('cache-control', `public, ${seconds}`)
        },
    })
    for (const folder of ['css', 'js', 'fonts', 'img', 'images'])
        app.get(`/${folder}/*`, files)

    // Browsers ask for this on pages that do not name an icon.
    app.get('/favicon.ico', (c) =>
        c.redirect('/images/favicon-package/favicon.ico', 301)
    )

    app.use(sessions(services))
    // Rejects forms sent from other websites.
    app.use(csrf({ origin: config.host }))

    app.route('/', pageRoutes)
    app.route('/', newsRoutes)
    app.route('/', leaderboardRoutes)
    app.route('/', clanRoutes)
    app.route('/', authRoutes(config))
    app.route('/account', accountRoutes)
    app.route('/data', dataRoutes)
    return app
}
