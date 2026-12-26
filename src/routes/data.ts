import { Hono } from 'hono'
import type { Env } from '../http.ts'

/**
 * JSON files that other FAF projects may read. Their format is unchanged from
 * the previous website.
 */
export const dataRoutes = new Hono<Env>()
    .use(async (c, next) => {
        await next()
        if (c.res.ok) c.header('cache-control', 'public, max-age=300')
    })
    .get('/newshub.json', async (c) =>
        c.json(await c.var.services.wordpress.newshub.get())
    )
    .get('/tournament-news.json', async (c) =>
        c.json(await c.var.services.wordpress.tournaments.get())
    )
    .get('/faf-teams.json', async (c) =>
        c.json(await c.var.services.wordpress.teams.get())
    )
    .get('/content-creators.json', async (c) =>
        c.json(await c.var.services.wordpress.creators.get())
    )
    .get('/clans.json', async (c) => c.json(await c.var.services.clans.all()))
    .get('/recent-players.json', async (c) => {
        const entries = await c.var.services.leaderboards.get('global')
        return c.json(
            entries.map(({ playerId, label }) => ({
                id: playerId,
                name: label,
            }))
        )
    })
    // Used by this site's own forms to suggest player names.
    .get('/player-names.json', async (c) => {
        const prefix = (c.req.query('q') ?? '').trim()
        if (prefix.length < 2) return c.json([])
        return c.json(await c.var.services.leaderboards.suggestPlayers(prefix))
    })
