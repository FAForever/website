import { Hono } from 'hono'
import {
    activeWithin,
    isLeaderboard,
    type Entry,
} from '../data/leaderboards.ts'
import { isLeague, type LeagueName, type Leagues } from '../data/leagues.ts'
import { send, type Env } from '../http.ts'
import {
    leaderboardPage,
    MONTH_OPTIONS,
    type LeaderboardQuery,
} from '../views/leaderboards.ts'
import {
    leaguePage,
    type LeagueQuery,
    type LeagueResult,
} from '../views/leagues.ts'
import { createView } from '../views/view.ts'
import { orUndefined } from './pages.ts'

const PAGE_SIZE = 100

export function paginate<T>(
    items: T[],
    requested: string | undefined,
    size: number
) {
    const pages = Math.max(1, Math.ceil(items.length / size))
    const page = Math.min(
        Math.max(1, Math.trunc(Number(requested)) || 1),
        pages
    )
    return {
        rows: items.slice((page - 1) * size, page * size),
        total: items.length,
        page,
        pages,
    }
}

/** Ranks count only players who were active in the chosen time. */
export function filterLeaderboard(entries: Entry[], query: LeaderboardQuery) {
    const search = query.search.toLowerCase()
    return activeWithin(entries, query.months)
        .map((entry, index) => ({ ...entry, rank: index + 1 }))
        .filter((entry) => entry.label.toLowerCase().includes(search))
}

async function readLeague(
    leagues: Leagues,
    query: LeagueQuery,
    requested: { season: string | undefined; page: string | undefined }
): Promise<LeagueResult | undefined> {
    const seasons = await leagues.seasons(query.league)
    const season =
        seasons.find(({ number }) => String(number) === requested.season) ??
        seasons[0]
    if (!season) return undefined

    const placements = await leagues.placements(season)
    const players = new Map<string, number>()
    for (const { tier } of placements)
        players.set(tier.division, (players.get(tier.division) ?? 0) + 1)

    const search = query.search.toLowerCase()
    const { rows, page, pages } = paginate(
        placements.filter(
            ({ player, tier }) =>
                (!query.division || tier.division === query.division) &&
                player.toLowerCase().includes(search)
        ),
        requested.page,
        PAGE_SIZE
    )
    return {
        seasons,
        season,
        divisions: [...players].map(([name, count]) => ({
            name,
            players: count,
        })),
        placed: placements.length,
        rows,
        page,
        pages,
    }
}

export const leaderboardRoutes = new Hono<Env>()
    .get('/leaderboards/leagues', async (c) => {
        const board = c.req.query('board') ?? ''
        const league: LeagueName = isLeague(board) ? board : '1v1'
        const query: LeagueQuery = {
            league,
            division: (c.req.query('division') ?? '').slice(0, 40),
            search: (c.req.query('q') ?? '').trim().slice(0, 40),
        }
        const result = await orUndefined(
            readLeague(c.var.services.leagues, query, {
                season: c.req.query('season'),
                page: c.req.query('page'),
            })
        )
        return send(c, leaguePage(createView(c), query, result))
    })
    .get('/leaderboards', async (c) => {
        const board = c.req.query('board') ?? '1v1'
        const months = Number(c.req.query('months'))
        const query: LeaderboardQuery = {
            board: isLeaderboard(board) ? board : '1v1',
            months: MONTH_OPTIONS.find((option) => option === months) ?? 1,
            search: (c.req.query('q') ?? '').trim().slice(0, 40),
        }
        const entries = await orUndefined(
            c.var.services.leaderboards.get(query.board)
        )
        return send(
            c,
            leaderboardPage(
                createView(c),
                query,
                entries &&
                    paginate(
                        filterLeaderboard(entries, query),
                        c.req.query('page'),
                        PAGE_SIZE
                    )
            )
        )
    })
    .get('/leaderboards/:file{[a-z0-9]+\\.json}', async (c) => {
        const name = c.req.param('file').replace('.json', '')
        if (!isLeaderboard(name))
            return c.json(
                { error: `Leaderboard "${name}" does not exist` },
                404
            )
        c.header('cache-control', 'public, max-age=60')
        return c.json(await c.var.services.leaderboards.get(name))
    })
