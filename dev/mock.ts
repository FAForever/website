/**
 * Stands in for the FAF API, Ory Hydra, WordPress, YouTube and GitHub, so that the whole
 * website can be used and tested without credentials or a network connection.
 * Everyone who logs in is the player "Mock_Commander". Changes are kept in
 * memory until the process ends.
 */
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Hono } from 'hono'
import type { Resource } from '../src/lib/faf-api.ts'

const fixture = (name: string) =>
    JSON.parse(
        readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8')
    )

const MOCK_USER = {
    id: '1',
    name: 'Mock_Commander',
    email: 'commander@example.com',
}
const LEADERBOARD_FILES: Record<string, string> = {
    global: 'leaderboard-global.json',
    ladder_1v1: 'leaderboard-1v1.json',
    tmm_2v2: 'leaderboard-2v2.json',
    tmm_3v3: 'leaderboard-2v2.json',
    tmm_4v4_full_share: 'leaderboard-4v4.json',
}

interface MockClan {
    id: string
    name: string
    tag: string
    description: string
    createTime: string
    leader: string
    founder: string
    members: { membershipId: string; playerId: string; joined: string }[]
}

const apiError = (detail: string, code = '100') => ({
    errors: [{ code, title: 'Mock error', detail }],
})

const totals = (
    items: unknown[],
    query: Record<string, string | undefined>
) => ({
    page: {
        totalPages: Math.ceil(
            items.length / Number(query['page[size]'] ?? 100)
        ),
    },
})

const page = <T>(items: T[], query: Record<string, string | undefined>) => {
    const size = Number(query['page[size]'] ?? 100)
    const start = (Number(query['page[number]'] ?? 1) - 1) * size
    return items.slice(start, start + size)
}

/** The clan of a player, as /me describes it. */
export interface MockMembership {
    id: number
    membershipId: number
    tag: string
    name: string
}

export interface MockOptions {
    /** Take news and other articles from this WordPress while it answers. */
    wordpressUrl?: string
    /** Read rankings and clans from this FAF API. Nothing is ever written to it. */
    live?: { url: string; token: () => Promise<string> }
    /** Who you are after logging in. */
    user?: { id: string; name: string; clan?: MockMembership }
}

export function createMock({ wordpressUrl, live, user }: MockOptions = {}) {
    const ME = { ...MOCK_USER, ...user }
    const players = new Map<string, string>([[ME.id, ME.name]])

    // The fixtures are from 2023. Their dates are moved so that the newest
    // game was played today, otherwise the time filters would hide everything.
    const boards = new Map<string, Resource[]>()
    for (const [id, file] of Object.entries(LEADERBOARD_FILES)) {
        const entries: any[] = fixture(file)
        const newest = Math.max(...entries.map((e) => Date.parse(e.date)))
        const shift = Date.now() - newest
        boards.set(
            id,
            entries.map((entry, index) => {
                const playerId = String(entry.playerId ?? 10_000 + index)
                if (id === 'global') players.set(playerId, entry.label)
                return {
                    type: 'leaderboardRating',
                    id: `${id}-${index}`,
                    attributes: {
                        rating: entry.rating,
                        totalGames: entry.totalgames,
                        wonGames: entry.wonGames,
                        updateTime: new Date(
                            Date.parse(entry.date) + shift
                        ).toISOString(),
                    },
                    relationships: {
                        player: { data: { type: 'player', id: playerId } },
                    },
                    // Not part of the API; used below to build `included`.
                    login: entry.label,
                } as Resource
            })
        )
    }

    const clans = new Map<string, MockClan>()
    const clanList = fixture('clans.json')
    for (const item of clanList.included ?? [])
        if (item.type === 'player') players.set(item.id, item.attributes.login)
    for (const item of clanList.data) {
        const leader = item.relationships.leader?.data?.id ?? '10000'
        clans.set(item.id, {
            id: item.id,
            ...item.attributes,
            leader,
            founder: leader,
            members: item.relationships.memberships.data.map(
                (ref: { id: string }, index: number) => {
                    const playerId =
                        index === 0 ? leader : String(10_000 + Number(ref.id))
                    if (!players.has(playerId))
                        players.set(playerId, `Player_${playerId}`)
                    return {
                        membershipId: ref.id,
                        playerId,
                        joined: item.attributes.createTime,
                    }
                }
            ),
        })
    }

    const reports: Resource[] = []
    const FIRST_NEW_ID = 900_000
    let nextId = FIRST_NEW_ID
    const isNew = (id: string | undefined) => Number(id) >= FIRST_NEW_ID
    const myClan = () =>
        [...clans.values()].find((clan) =>
            clan.members.some((member) => member.playerId === ME.id)
        )
    const playerResource = (id: string): Resource => ({
        type: 'player',
        id,
        attributes: { login: players.get(id) ?? `Player_${id}` },
    })
    const clanResource = (clan: MockClan): Resource => ({
        type: 'clan',
        id: clan.id,
        attributes: {
            name: clan.name,
            tag: clan.tag,
            description: clan.description,
            createTime: clan.createTime,
            requiresInvitation: true,
        },
        relationships: {
            leader: { data: { type: 'player', id: clan.leader } },
            founder: { data: { type: 'player', id: clan.founder } },
            memberships: {
                data: clan.members.map(({ membershipId }) => ({
                    type: 'clanMembership',
                    id: membershipId,
                })),
            },
        },
    })

    const app = new Hono()

    // --- Ory Hydra ---------------------------------------------------------
    const validTokens = new Set<string>()
    const usedRefreshTokens = new Set<string>()
    app.get('/oauth2/auth', (c) => {
        const url = new URL(c.req.query('redirect_uri')!)
        url.searchParams.set('code', 'mock-code')
        url.searchParams.set('state', c.req.query('state') ?? '')
        return c.redirect(url.href)
    })
    app.post('/oauth2/token', async (c) => {
        const body = await c.req.parseBody()
        if (!body.client_id || !body.client_secret)
            return c.json({ error: 'invalid_client' }, 401)
        if (body.grant_type === 'refresh_token') {
            // Like Hydra, accept each refresh token only once.
            const token = String(body.refresh_token)
            if (usedRefreshTokens.has(token))
                return c.json({ error: 'invalid_grant' }, 400)
            usedRefreshTokens.add(token)
        }
        const service = body.grant_type === 'client_credentials'
        const access = `${service ? 'service' : 'user'}-${randomBytes(8).toString('hex')}`
        validTokens.add(access)
        return c.json({
            access_token: access,
            expires_in: 43_200,
            ...(!service && { refresh_token: randomBytes(16).toString('hex') }),
        })
    })
    /** For tests: makes the API reject every token issued so far. */
    app.post('/mock/expire-tokens', (c) => {
        validTokens.clear()
        return c.text('ok')
    })

    // --- WordPress ---------------------------------------------------------
    app.get('/wp-json/wp/v2/posts/', async (c) => {
        if (wordpressUrl) {
            const { pathname, search } = new URL(c.req.url)
            const live = await fetch(wordpressUrl + pathname + search, {
                signal: AbortSignal.timeout(6_000),
            }).catch(() => undefined)
            if (live?.ok) return c.json(await live.json())
            console.warn('WordPress is unreachable, using sample articles')
        }
        const category = Number(c.req.query('categories'))
        const file = {
            587: 'news.json',
            283: 'newshub.json',
            638: 'tournament-news.json',
            639: 'content-creators.json',
            636: 'faf-teams.json',
        }[category]
        const posts: any[] = file ? fixture(file) : []
        return c.json(
            posts.map((post) => ({
                title: { rendered: post.title ?? '' },
                content: { rendered: post.content },
                date: post.date ?? '2026-01-01T00:00:00',
                categories: post.category ?? [category],
                newshub_externalLinkUrl: post.link,
                newshub_sortIndex: post.sortIndex,
                _embedded: {
                    author: [{ name: post.author ?? 'FAF' }],
                    ...(post.media && {
                        'wp:featuredmedia': [
                            { source_url: '/img/community.webp' },
                        ],
                    }),
                },
            }))
        )
    })

    // --- YouTube -----------------------------------------------------------
    app.get('/feeds/videos.xml', (c) =>
        c.body(
            `<feed><entry><yt:videoId>dQw4w9WgXcQ</yt:videoId><title>FAF &amp; friends</title><published>${new Date().toISOString()}</published></entry></feed>`,
            200,
            { 'content-type': 'text/xml' }
        )
    )

    // --- GitHub ------------------------------------------------------------
    app.get('/repos/:owner/:repo/releases/latest', (c) =>
        c.json({
            tag_name: 'v2026.1.0',
            assets: [
                ['faf_unix_2026_1_0.tar.gz', 157_000_000],
                ['faf_windows-x64_2026_1_0.exe', 281_000_000],
            ].map(([name, size]) => ({
                name,
                size,
                browser_download_url: `https://github.com/FAForever/downlords-faf-client/releases/download/v2026.1.0/${name}`,
            })),
        })
    )

    // --- FAF API -----------------------------------------------------------
    const isUser = (authorization: string | undefined) =>
        authorization?.startsWith('Bearer user-')
    const api = new Hono()
    api.use(async (c, next) => {
        const token = c.req.header('authorization')?.replace('Bearer ', '')
        if (!token || !validTokens.has(token))
            return c.json(apiError('Unauthorized'), 401)
        if (c.req.method !== 'GET' && !isUser(c.req.header('authorization')))
            return c.json(apiError('Forbidden'), 403)
        await next()
    })

    api.get('/me', (c) => {
        const clan = myClan()
        return c.json({
            data: {
                type: 'me',
                id: 'me',
                attributes: {
                    userId: Number(ME.id),
                    userName: players.get(ME.id),
                    email: ME.email,
                    clan: clan
                        ? {
                              id: Number(clan.id),
                              membershipId: Number(
                                  clan.members.find(
                                      (m) => m.playerId === ME.id
                                  )!.membershipId
                              ),
                              tag: clan.tag,
                              name: clan.name,
                          }
                        : (user?.clan ?? null),
                },
            },
        })
    })

    if (live)
        api.on(
            'GET',
            [
                '/data/leaderboardRating',
                '/data/leagueSeason',
                '/data/leagueSeasonScore',
                '/data/player',
                '/data/clan',
                '/data/clan/:id',
            ],
            async (c, next) => {
                const { pathname, search, searchParams } = new URL(c.req.url)
                // Clans created here do not exist at FAF.
                if (isNew(c.req.param('id'))) return next()
                // Players by name belong to the mocked clans and reports.
                if (
                    pathname === '/data/player' &&
                    !searchParams.get('filter')?.startsWith('id=in=')
                )
                    return next()
                const response = await fetch(live.url + pathname + search, {
                    headers: { authorization: `Bearer ${await live.token()}` },
                    signal: AbortSignal.timeout(20_000),
                })
                if (!response.ok)
                    console.warn(`${pathname} answered ${response.status}`)
                return new Response(await response.text(), {
                    // A 401 would make the website renew its mocked token.
                    status: response.status === 401 ? 502 : response.status,
                    headers: { 'content-type': 'application/json' },
                })
            }
        )

    api.get('/data/leaderboardRating', (c) => {
        const query = c.req.query()
        const id = query.filter?.match(/technicalName=="(\w+)"/)?.[1] ?? ''
        const since = query.filter?.match(/updateTime=ge="([^"]+)"/)?.[1] ?? ''
        const board = (boards.get(id) ?? []).filter(
            (row) => row.attributes.updateTime >= since
        )
        const rows = page(board, query)
        return c.json({
            meta: totals(board, query),
            data: rows,
            included: rows.map((row: any) => ({
                type: 'player',
                id: row.relationships.player.data.id,
                attributes: { login: row.login },
            })),
        })
    })

    // Seasons and placements are invented from the 1v1 ratings.
    const divisions = [
        'bronze',
        'silver',
        'gold',
        'diamond',
        'master',
        'grandmaster',
    ]
    const leagueNames = ['1v1', '2v2', '3v3', '4v4_full_share']
    const quarter = 91 * 86_400_000
    const seasons = leagueNames.flatMap((_, league) =>
        [0, 1, 2].map((age) => ({
            type: 'leagueSeason',
            id: String(league * 3 + 3 - age),
            attributes: {
                seasonNumber: 3 - age,
                startDate: new Date(
                    Date.now() - quarter * (age + 0.5)
                ).toISOString(),
                endDate: new Date(
                    Date.now() - quarter * (age - 0.5)
                ).toISOString(),
            },
            relationships: {
                league: { data: { type: 'league', id: String(league + 1) } },
            },
        }))
    )
    const numerals = ['V', 'IV', 'III', 'II', 'I']
    const tiers = divisions.flatMap((name, division) => [
        {
            type: 'leagueSeasonDivision',
            id: String(division + 1),
            attributes: { nameKey: name, divisionIndex: division + 1 },
        },
        ...(name === 'grandmaster' ? ['I'] : numerals).map(
            (nameKey, index) => ({
                type: 'leagueSeasonDivisionSubdivision',
                id: String(division * 5 + index + 1),
                attributes: { nameKey, subdivisionIndex: index + 1 },
                relationships: {
                    leagueSeasonDivision: {
                        data: {
                            type: 'leagueSeasonDivision',
                            id: String(division + 1),
                        },
                    },
                },
            })
        ),
    ])
    api.get('/data/leagueSeason', (c) =>
        c.json({
            meta: totals(seasons, c.req.query()),
            data: page(seasons, c.req.query()),
            included: leagueNames.map((name, index) => ({
                type: 'league',
                id: String(index + 1),
                attributes: { technicalName: `${name}_league` },
            })),
        })
    )
    api.get('/data/leagueSeasonScore', (c) => {
        const season = Number(c.req.query('filter')?.match(/\d+/)?.[0])
        const scores = (boards.get('ladder_1v1') ?? [])
            .filter((_, index) => index % 5 === season % 5)
            .map((row: any, index) => ({
                type: 'leagueSeasonScore',
                id: String(index + 1),
                attributes: {
                    loginId: Number(row.relationships.player.data.id),
                    score: index % 11,
                    gameCount: 10 + ((index * 7) % 60),
                },
                relationships: {
                    leagueSeasonDivisionSubdivision: {
                        data: {
                            type: 'leagueSeasonDivisionSubdivision',
                            id: String(
                                Math.max(1, 26 - Math.floor(index / 45))
                            ),
                        },
                    },
                },
            }))
        return c.json({
            meta: totals(scores, c.req.query()),
            data: page(scores, c.req.query()),
            included: tiers,
        })
    })

    api.get('/data/player', (c) => {
        const ids = c.req.query('filter')?.match(/^id=in=\((.*)\)$/)?.[1]
        if (ids)
            return c.json({
                meta: { page: { totalPages: 1 } },
                data: ids
                    .split(',')
                    .filter((id) => players.has(id))
                    .map((id) => playerResource(id)),
            })
        const name = c.req.query('filter')?.match(/^login=="(.*)"$/)?.[1]
        const found = [...players].find(
            ([, login]) => login.toLowerCase() === name?.toLowerCase()
        )
        return c.json({ data: found ? [playerResource(found[0])] : [] })
    })

    api.get('/data/game', (c) => {
        const id = c.req.query('filter')?.replace('id==', '') ?? ''
        // Games with a long number do not exist here.
        return c.json({ data: id.length < 9 ? [{ type: 'game', id }] : [] })
    })

    api.get('/data/clan', (c) => {
        const rows = page([...clans.values()], c.req.query())
        return c.json({
            meta: totals([...clans.values()], c.req.query()),
            data: rows.map(clanResource),
            included: rows.map((clan) => playerResource(clan.leader)),
        })
    })
    api.get('/data/clan/:id', (c) => {
        const clan = clans.get(c.req.param('id'))
        if (!clan) return c.json(apiError('Unknown clan'), 404)
        return c.json({
            data: clanResource(clan),
            included: clan.members.flatMap((member) => [
                playerResource(member.playerId),
                {
                    type: 'clanMembership',
                    id: member.membershipId,
                    attributes: { createTime: member.joined },
                    relationships: {
                        player: {
                            data: { type: 'player', id: member.playerId },
                        },
                    },
                },
            ]),
        })
    })
    api.patch('/data/clan/:id', async (c) => {
        const clan = clans.get(c.req.param('id'))
        if (!clan) return c.json(apiError('Unknown clan'), 404)
        const { data } = (await c.req.json()) as { data: any }
        Object.assign(clan, data.attributes)
        clan.leader = data.relationships?.leader?.data?.id ?? clan.leader
        return c.body(null, 204)
    })
    api.delete('/data/clan/:id', (c) => {
        clans.delete(c.req.param('id'))
        return c.body(null, 204)
    })
    api.delete('/data/clanMembership/:id', (c) => {
        for (const clan of clans.values())
            clan.members = clan.members.filter(
                (member) => member.membershipId !== c.req.param('id')
            )
        return c.body(null, 204)
    })

    api.post('/clans/create', (c) => {
        const { name = '', tag = '', description = '' } = c.req.query()
        if ([...clans.values()].some((clan) => clan.name === name))
            return c.json(
                apiError(`The clan name '${name}' is already taken`),
                422
            )
        const id = String(nextId++)
        const now = new Date().toISOString()
        clans.set(id, {
            id,
            name,
            tag,
            description,
            createTime: now,
            leader: ME.id,
            founder: ME.id,
            members: [
                {
                    membershipId: String(nextId++),
                    playerId: ME.id,
                    joined: now,
                },
                // Someone to remove from the clan or to hand it over to.
                {
                    membershipId: String(nextId++),
                    playerId: '10001',
                    joined: now,
                },
            ],
        })
        return c.json({ id: Number(id), type: 'clan' })
    })
    api.get('/clans/generateInvitationLink', (c) => {
        const clan = clans.get(c.req.query('clanId') ?? '')
        const payload = Buffer.from(
            JSON.stringify({ clan: { id: clan?.id, name: clan?.name } })
        ).toString('base64url')
        return c.json({ jwtToken: `mock.${payload}.signature` })
    })
    api.post('/clans/joinClan', (c) => {
        const payload = JSON.parse(
            Buffer.from(
                c.req.query('token')!.split('.')[1]!,
                'base64url'
            ).toString()
        )
        const clan = clans.get(payload.clan.id)
        if (!clan) return c.json(apiError('Clan does not exist', '152'), 422)
        clan.members.push({
            membershipId: String(nextId++),
            playerId: ME.id,
            joined: new Date().toISOString(),
        })
        return c.body(null, 200)
    })

    api.get('/data/moderationReport', (c) =>
        c.json({
            meta: totals(reports, c.req.query()),
            data: page(reports, c.req.query()),
            included: [
                ...new Set(
                    reports.flatMap((r: any) =>
                        r.relationships.reportedUsers.data.map((u: any) => u.id)
                    )
                ),
            ].map((id) => playerResource(id)),
        })
    )
    api.post('/data/moderationReport', async (c) => {
        const { data } = (await c.req.json()) as { data: any }
        const report: Resource = {
            ...data[0],
            id: String(nextId++),
            attributes: {
                ...data[0].attributes,
                createTime: new Date().toISOString(),
                reportStatus: 'AWAITING',
                moderatorNotice: null,
            },
        }
        reports.unshift(report)
        return c.json({ data: [report] }, 201)
    })

    api.post('/users/buildSteamLinkUrl', async (c) => {
        const { callbackUrl } = await c.req.parseBody()
        return c.json({ steamUrl: callbackUrl })
    })
    api.get('/users/buildGogProfileToken', (c) =>
        c.json({ gogToken: 'FAF-mock-1234567890' })
    )
    // Any form containing "wrong" shows what an error looks like.
    for (const action of [
        'changeUsername',
        'changeEmail',
        'changePassword',
        'linkToGog',
        'resyncAccount',
    ])
        api.post(`/users/${action}`, async (c) => {
            const body = await c.req.parseBody()
            if (Object.values(body).includes('wrong'))
                return c.json(apiError('Your old password was incorrect'), 422)
            if (typeof body.newUsername === 'string')
                players.set(ME.id, body.newUsername)
            return c.body(null, 200)
        })

    app.route('/', api)
    return app
}
