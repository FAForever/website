import { Hono } from 'hono'
import type { Cached } from '../lib/cached.ts'
import { DOCUMENTS, loadDocument } from '../lib/documents.ts'
import { send, type Env } from '../http.ts'
import { homePage } from '../views/home.ts'
import * as pages from '../views/pages.ts'
import { createView } from '../views/view.ts'

/** The value, or undefined if the upstream service has never answered. */
export const orUndefined = <T>(value: Cached<T> | Promise<T>) =>
    ('get' in value ? value.get() : value).catch(() => undefined)

export const pageRoutes = new Hono<Env>()
    .get('/', (c) => {
        // The home page never waits. Sections without data are left out.
        const { leaderboards, wordpress } = c.var.services
        return send(
            c,
            homePage(createView(c), {
                activePlayers: leaderboards.active('global')?.length,
                news: wordpress.newshub.peek(),
                events: wordpress.tournaments.peek(),
                ladder: leaderboards.active('1v1'),
            })
        )
    })
    .get('/play', async (c) =>
        send(
            c,
            pages.playPage(
                createView(c),
                await orUndefined(c.var.services.release)
            )
        )
    )
    .get('/campaign-missions', (c) =>
        send(c, pages.campaignPage(createView(c)))
    )
    .get('/ai', (c) => send(c, pages.aiPage(createView(c))))
    .get('/scfa-vs-faf', (c) => send(c, pages.changesPage(createView(c))))
    .get('/tutorials-guides', (c) =>
        send(c, pages.tutorialsPage(createView(c)))
    )
    .get('/contribution', (c) => send(c, pages.contributePage(createView(c))))
    .get('/donation', (c) => send(c, pages.donatePage(createView(c))))
    .get('/content-creators', async (c) =>
        send(
            c,
            pages.creatorsPage(
                createView(c),
                await orUndefined(c.var.services.creators)
            )
        )
    )
    .get('/faf-teams', (c) => send(c, pages.teamsPage(createView(c))))

for (const name of DOCUMENTS) {
    const document = loadDocument(name)
    pageRoutes.get(`/${name}`, (c) => {
        const view = createView(c)
        return send(
            c,
            pages.documentPage(view, view.t.documents[name], document)
        )
    })
}

// Addresses from earlier versions of the site that are still linked from the
// FAF clients, the forum and the wiki.
const MOVED: Record<string, string> = {
    '/coc': '/rules',
    '/report_submitted': '/account/report',
}
for (const [from, to] of Object.entries(MOVED))
    pageRoutes.get(from, (c) => c.redirect(to, 301))

// What the user service has taken over. The clients, the wiki and FAF's emails
// still link to these addresses.
const IN_USER_SERVICE: Record<string, string> = {
    '/account/register': '/register',
    '/account/password/reset': '/recover-account',
    '/account/username/change': '/ucp/username',
    '/account/changeUsername': '/ucp/username',
    '/account/changeEmail': '/ucp/email',
    '/account/changePassword': '/ucp/password',
    '/account/link': '/ucp/linking',
    '/account/linkGog': '/ucp/linking',
    '/account/connect': '/ucp/linking',
}
for (const [from, to] of Object.entries(IN_USER_SERVICE))
    pageRoutes.get(from, (c) =>
        c.redirect(c.var.services.config.userServiceUrl + to)
    )
