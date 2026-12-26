import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startWebsite } from './helpers.ts'

let site: Awaited<ReturnType<typeof startWebsite>>
before(async () => {
    site = await startWebsite()
})
after(() => site.stop())

const PUBLIC_PAGES = [
    '/',
    '/play',
    '/news',
    '/newshub',
    '/leaderboards',
    '/leaderboards/leagues',
    '/clans',
    '/clans/view/21',
    '/campaign-missions',
    '/scfa-vs-faf',
    '/ai',
    '/donation',
    '/tutorials-guides',
    '/faf-teams',
    '/contribution',
    '/content-creators',
    '/rules',
    '/moderation',
    '/privacy',
    '/tos',
    '/cg',
]
const MEMBER_PAGES = [
    '/account',
    '/account/link',
    '/account/linkGog',
    '/account/report',
    '/account/changePassword',
    '/account/changeEmail',
    '/account/changeUsername',
    '/account/resync',
    '/clans/create',
]

test('every public page works without logging in', async () => {
    for (const path of PUBLIC_PAGES) {
        const response = await site.visitor().get(path)
        assert.equal(response.status, 200, path)
        assert.match(await response.text(), /<h1|class="hub"/, path)
    }
})

test('pages for members ask for a login and return afterwards', async () => {
    for (const path of MEMBER_PAGES) {
        const visitor = site.visitor()
        const response = await visitor.get(path)
        assert.equal(response.status, 302, path)
        assert.equal(
            response.headers.get('location'),
            `/login?return=${encodeURIComponent(path)}`
        )
        assert.equal((await visitor.login(path)).headers.get('location'), path)
        assert.equal((await visitor.get(path)).status, 200, path)
    }
})

test('a login with a foreign state is refused', async () => {
    const visitor = site.visitor()
    await visitor.get('/login')
    const response = await visitor.get('/callback?code=x&state=wrong')
    assert.equal(response.headers.get('location'), '/')
    assert.equal((await visitor.get('/account')).status, 302)
})

test('forms from other websites are refused', async () => {
    const visitor = site.visitor()
    await visitor.login()
    const response = await visitor.post('/logout', {}, 'https://evil.example')
    assert.equal(response.status, 403)
    assert.equal((await visitor.get('/account')).status, 200)
})

test('unknown addresses are 404, in the format that was asked for', async () => {
    const visitor = site.visitor()
    assert.equal((await visitor.get('/nope')).status, 404)
    assert.equal((await visitor.get('/clans/view/999999999')).status, 404)
    const json = await visitor.get('/leaderboards/nope.json')
    assert.equal(json.status, 404)
    assert.match(json.headers.get('content-type')!, /json/)
})

test('addresses used by the clients keep working', async () => {
    const visitor = site.visitor()
    const target = async (path: string) =>
        (await visitor.get(path)).headers.get('location')
    assert.equal(await target('/clan/21'), '/clans/view/21')
    assert.equal(await target('/coc'), '/rules')
    assert.equal(
        await target('/account/username/change'),
        '/account/changeUsername'
    )
    assert.match((await target('/account/register'))!, /\/register$/)
    assert.match(
        (await target('/account/password/reset'))!,
        /\/recover-account$/
    )
    for (const name of [
        'newshub',
        'tournament-news',
        'faf-teams',
        'content-creators',
        'recent-players',
        'clans',
    ])
        assert.ok(
            Array.isArray(
                await (await visitor.get(`/data/${name}.json`)).json()
            ),
            name
        )
})

test('a clan from its creation to its end', async () => {
    const visitor = site.visitor()
    await visitor.login()
    const form = {
        clan_name: 'Test <Clan>',
        clan_tag: 'T<T',
        clan_description: 'Hi',
    }

    const invalid = await visitor.post('/clans/create', {
        ...form,
        clan_tag: 'LONG',
    })
    assert.equal(invalid.status, 422)
    assert.match(await invalid.text(), /Test &lt;Clan&gt;/)

    const created = await visitor.post('/clans/create', form)
    const page = created.headers.get('location')!
    assert.match(page, /^\/clans\/view\/\d+$/)
    const html = await (await visitor.get(page)).text()
    assert.match(html, /<h1>Test &lt;Clan&gt;<\/h1>/)

    const invite = await visitor.post('/clans/invite', {
        invited_player: 'TURBO2',
    })
    assert.match(await invite.text(), /\/clans\/invite-accept\?token=/)

    await visitor.post('/clans/leave')
    assert.equal(
        (await visitor.get('/clans/manage')).status,
        200,
        'leaders cannot leave'
    )

    const kick = /action="(\/clans\/kick\/\d+)"/.exec(html)![1]!
    await visitor.post(kick)
    assert.doesNotMatch(
        await (await visitor.get(page)).text(),
        /\/clans\/kick\//
    )

    await visitor.post('/clans/destroy')
    assert.equal(
        (await visitor.get('/clans/manage')).status,
        200,
        'needs confirmation'
    )
    await visitor.post('/clans/destroy', { understood: 'yes' })
    assert.equal((await visitor.get(page)).status, 404)
})

test('account forms explain what went wrong', async () => {
    const visitor = site.visitor()
    await visitor.login()
    const mismatch = await visitor.post('/account/changePassword', {
        old_password: 'old',
        password: '123456',
        password_confirm: '654321',
    })
    assert.equal(mismatch.status, 422)
    const refused = await visitor.post('/account/changePassword', {
        old_password: 'wrong',
        password: '123456',
        password_confirm: '123456',
    })
    assert.match(await refused.text(), /Your old password was incorrect/)
    const done = await visitor.post('/account/changePassword', {
        old_password: 'old',
        password: '123456',
        password_confirm: '123456',
    })
    assert.equal(done.status, 200)
})

test('a report reaches the API unchanged', async () => {
    const visitor = site.visitor()
    await visitor.login()
    const response = await visitor.post('/account/report', {
        offender: 'TURBO2',
        game_id: '',
        game_timecode: '12:30',
        report_description: 'a < b & c',
    })
    assert.equal(response.status, 200)
    assert.match(await response.text(), /<td>a &lt; b &amp; c<\/td>/)
})

test('expired tokens are renewed without the visitor noticing', async () => {
    const visitor = site.visitor()
    await visitor.login()
    for (let round = 0; round < 2; round++) {
        await fetch(`${site.mockUrl}/mock/expire-tokens`, { method: 'POST' })
        assert.equal((await visitor.get('/account')).status, 200)
    }
})

test('other domains of the website lead to its public address', async () => {
    for (const host of ['faforever.com', 'clans.faforever.com']) {
        const response = await site.visitor().get(`https://${host}/clans?q=a`)
        assert.equal(response.status, 301)
        assert.equal(
            response.headers.get('location'),
            'http://localhost:3000/clans?q=a'
        )
    }
})

test('the news page lists the news hub first, then the articles', async () => {
    const html = await (await site.visitor().get('/news')).text()
    const hub = html.indexOf('Weekly Sunday Tournaments!')
    const article = html.indexOf('/news/balance-patch-3750-is-live')
    assert.ok(hub > 0 && article > hub)
})

test('leagues list the highest division first and can be filtered', async () => {
    const visitor = site.visitor()
    const all = await (await visitor.get('/leaderboards/leagues')).text()
    assert.ok(all.indexOf('Grandmaster') < all.indexOf('Master I'))
    const bronze = await (
        await visitor.get('/leaderboards/leagues?division=bronze&season=2')
    ).text()
    assert.match(bronze, /Bronze V/)
    assert.doesNotMatch(bronze, /Gold V/)
})
