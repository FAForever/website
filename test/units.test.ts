import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Hono } from 'hono'
import { loadConfig } from '../src/config.ts'
import { Leaderboards, activeSince } from '../src/data/leaderboards.ts'
import { latestVideo } from '../src/data/creators.ts'
import { excerpt, plainText } from '../src/data/wordpress-markup.ts'
import { slugify } from '../src/data/wordpress.ts'
import { localPath } from '../src/http.ts'
import { Cached, Unavailable } from '../src/lib/cached.ts'
import { loadDocument } from '../src/lib/documents.ts'
import { FafApi, rsql } from '../src/lib/faf-api.ts'
import { openCookie } from '../src/lib/cookies.ts'
import { invitedClan, searchClans } from '../src/routes/clans.ts'
import { filterLeaderboard, paginate } from '../src/routes/leaderboards.ts'
import { linkify } from '../src/views/components.ts'

const secrets = (value: string) => ({
    SESSION_SECRET_KEY: value,
    OAUTH_CLIENT_ID: 'id',
    OAUTH_CLIENT_SECRET: value,
    OAUTH_M2M_CLIENT_ID: 'id',
    OAUTH_M2M_CLIENT_SECRET: value,
})

test('config rejects missing and placeholder secrets in public', () => {
    const HOST = 'https://www.faforever.com'
    assert.throws(() => loadConfig({ HOST }), /SESSION_SECRET_KEY/)
    assert.throws(() => loadConfig({ HOST, ...secrets('banana') }))
    assert.equal(loadConfig({ HOST, ...secrets('s3cret') }).host, HOST)
    assert.ok(loadConfig({ HOST: 'http://localhost:1', ...secrets('banana') }))
})

test('cache serves old data while refreshing and when a refresh fails', async () => {
    let now = 0
    let load = async () => 'first'
    const cached = new Cached('test', () => load(), {
        ttlMs: 10,
        retryMs: 5,
        now: () => now,
    })
    assert.equal(await cached.get(), 'first')

    now = 20
    load = async () => 'second'
    assert.equal(await cached.get(), 'first')
    await new Promise(setImmediate)
    assert.equal(await cached.get(), 'second')

    now = 40
    load = async () => {
        throw new Error('upstream is down')
    }
    assert.equal(await cached.get(), 'second')
    await new Promise(setImmediate)
    assert.equal(await cached.get(), 'second')
})

test('cache loads once for concurrent readers and gives up after a while', async () => {
    let calls = 0
    const slow = new Cached(
        'slow',
        () => {
            calls++
            return new Promise<never>(() => {})
        },
        { ttlMs: 10 }
    )
    const reads = [slow.get(5), slow.get(5)]
    for (const read of reads) await assert.rejects(read, Unavailable)
    assert.equal(calls, 1)
})

test('cookies resist tampering, reuse and expiry', async (t) => {
    const HOST = 'http://localhost:1'
    const read = async (cookie: string, name = 'a', secret = 'secret') => {
        const app = new Hono().get('/', async (c) => {
            const config = loadConfig({ HOST, ...secrets(secret) })
            return c.json(await openCookie(c, config, name, 600))
        })
        return (await app.request('/', { headers: { cookie } })).json()
    }
    const write = async (value: object) => {
        const app = new Hono().get('/', async (c) => {
            const config = loadConfig({ HOST, ...secrets('secret') })
            const cookie = await openCookie(c, config, 'a', 600)
            await Object.assign(cookie, value).save()
            return c.text('')
        })
        return (await app.request('/')).headers
            .getSetCookie()
            .map((cookie) => cookie.split(';')[0]!)
    }

    const [cookie = ''] = await write({ id: 1 })
    assert.deepEqual(await read(cookie), { id: 1 })
    assert.deepEqual(await read(cookie.replace('a=', 'b='), 'b'), {})
    assert.deepEqual(await read(cookie, 'a', 'new'), {})
    assert.deepEqual(
        await read(cookie.slice(0, 60) + '_' + cookie.slice(61)),
        {}
    )

    // The tokens of a player with many roles
    const large = { token: 'x'.repeat(6000) }
    const parts = await write(large)
    assert.ok(parts.length > 1)
    for (const part of parts) assert.ok(part.length < 4096)
    assert.deepEqual(await read(parts.join('; ')), large)

    t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 3_600_000 })
    assert.deepEqual(await read(cookie), {})
})

test('login only returns to paths on this site', () => {
    assert.equal(localPath('/clans?q=a'), '/clans?q=a')
    for (const path of [
        '//evil.example',
        '/\\evil.example',
        'https://evil.example',
        '/\t/evil.example',
        '',
        undefined,
    ])
        assert.equal(localPath(path), '/')
})

test('names cannot break out of an API filter', () => {
    assert.equal(rsql('a"b\\c'), '"a\\"b\\\\c"')
})

test('article addresses stay as they were on the previous website', () => {
    const expected = {
        'FAF Daily &#8211; Guess the daily': 'faf-daily-8211-guess-the-daily',
        'New FAFLive CoopNews v2.0': 'new-faf-live-coop-news-v2-0',
        'Über Größe – 1v1 LoTS2025': 'uber-gro-e-1v1-lo-ts2025',
        "Jip's blog": 'jip-s-blog',
    }
    for (const [title, slug] of Object.entries(expected))
        assert.equal(slugify(title), slug)
})

test('WordPress texts become plain text', () => {
    assert.equal(plainText('<p>A &amp; B&#8217;s</p>'), 'A & B’s')
    assert.ok(excerpt('<p>one two three four</p>', 9).length <= 10)
})

test('leaderboard ranks ignore inactive players but not the search', () => {
    const entry = (label: string, date: string) => ({
        playerId: label,
        label,
        date,
        rating: 1,
        totalgames: 1,
        wonGames: 1,
    })
    const today = new Date().toISOString()
    const rows = filterLeaderboard(
        [
            entry('Old', '2010-01-01T00:00:00Z'),
            entry('Ann', today),
            entry('Bob', today),
        ] as any,
        { board: '1v1', months: 1, search: 'bob' }
    )
    assert.deepEqual(
        rows.map(({ label, rank }) => [label, rank]),
        [['Bob', 2]]
    )
    assert.equal(
        activeSince(1, Date.parse('2026-03-31T12:00:00Z')),
        '2026-03-01T12:00:00.000Z'
    )
})

test('pages outside of the range show the nearest page', () => {
    const items = [1, 2, 3]
    assert.deepEqual(paginate(items, '99', 2).rows, [3])
    assert.deepEqual(paginate(items, '-1', 2).rows, [1, 2])
    assert.deepEqual(paginate(items, 'x', 2).rows, [1, 2])
    assert.equal(paginate([], '1', 2).pages, 1)
})

test('searching for a tag lists that clan first', () => {
    const clan = (name: string, tag: string) => ({
        id: 1,
        name,
        tag,
        leaderName: 'x',
        population: 1,
        createTime: '',
    })
    const found = searchClans(
        [clan('Devils', 'DVL'), clan('Developers', 'DEV')] as any,
        'dev',
        'members'
    )
    assert.equal(found[0]?.name, 'Developers')
})

test('invitations survive malformed input', () => {
    assert.equal(invitedClan('nonsense'), undefined)
})

test('clan descriptions turn into links without markup from users', async () => {
    const markup = (
        await Promise.all(linkify('<b> https://a.example/x?y=1&z=2.'))
    ).join('')
    assert.match(
        markup,
        /^&lt;b&gt; <a href="https:\/\/a\.example\/x\?y=1&amp;z=2"[^>]*>/
    )
    assert.match(markup, /<\/a\s*>\.$/)
    assert.doesNotMatch(
        (await Promise.all(linkify('javascript:alert(1)'))).join(''),
        /<a/
    )
})

test('links inside the documents lead to existing headings', () => {
    for (const name of [
        'rules',
        'moderation',
        'privacy',
        'tos',
        'cg',
    ] as const) {
        const { html } = loadDocument(name)
        for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
            assert.ok(html.includes(`id="${id}"`), `${name}#${id}`)
    }
})

test('collections are read to the last page, even after a short one', async (t) => {
    const pages = [['1', '2'], ['2'], ['3', '4']]
    t.mock.method(globalThis, 'fetch', async (url: URL) => {
        const page = Number(url.searchParams.get('page[number]'))
        return Response.json({
            data: pages[page - 1]!.map((id) => ({
                type: 'clan',
                id,
                attributes: {},
            })),
            meta: { page: { totalPages: pages.length } },
        })
    })
    const api = new FafApi('http://api.test', {
        token: async () => 'token',
        renew: async () => {},
    })
    const { data } = await api.getAll('/data/clan', {})
    assert.deepEqual(
        data.map(({ id }) => id),
        ['1', '2', '3', '4']
    )
})

test('leaderboards read only changed ratings between two full loads', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-06-01') })
    const row = (id: string, rating: number, updateTime: string) => ({
        type: 'leaderboardRating',
        id,
        attributes: { rating, updateTime, totalGames: 1, wonGames: 1 },
        relationships: { player: { data: { type: 'player', id } } },
    })
    let rows = [
        row('1', 1500, '2026-05-31T23:00:00Z'),
        row('2', 1400, '2026-05-31T22:00:00Z'),
    ]
    const filters: string[] = []
    const api = {
        getAll: async (_: string, query: { filter: string }) => {
            filters.push(query.filter)
            return { data: rows, included: [] }
        },
    } as unknown as FafApi
    const boards = new Leaderboards(api)
    const ranking = async () => {
        boards.peek('1v1')
        await new Promise(setImmediate)
        return (await boards.get('1v1')).map(({ playerId }) => playerId)
    }
    assert.deepEqual(await ranking(), ['1', '2'])

    rows = [row('2', 1600, '2026-06-01T00:04:00Z')]
    t.mock.timers.tick(5 * 60_000)
    assert.deepEqual(await ranking(), ['2', '1'])
    assert.match(filters[1]!, /2026-05-31T22:50:00/)

    t.mock.timers.tick(60 * 60_000)
    assert.deepEqual(await ranking(), ['2'])
    assert.match(filters[2]!, /2025-06-01/)
})

test('the latest video of a creator', () => {
    const entry = (id: string, title: string) =>
        `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>2026-12-01T10:00:00+00:00</published></entry>`
    const feed = `<feed><title>Channel</title>${entry('new', 'Dawn of War')}${entry('old', 'FAF &amp; friends')}</feed>`
    assert.equal(latestVideo(feed)?.title, 'Dawn of War')
    assert.deepEqual(latestVideo(feed, true), {
        title: 'FAF & friends',
        url: 'https://www.youtube.com/watch?v=old',
        date: '2026-12-01T10:00:00+00:00',
    })
    assert.equal(latestVideo('<feed></feed>'), undefined)
})
