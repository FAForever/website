import { Hono } from 'hono'
import { clanActions, findPlayer, type ClanSummary } from '../data/clans.ts'
import {
    currentUser,
    flash,
    readForm,
    reloadUser,
    requireLogin,
    send,
    userApi,
    type Ctx,
    type Env,
} from '../http.ts'
import { messages, pickLocale } from '../i18n/index.ts'
import {
    acceptInvitationPage,
    clanFormPage,
    clanPage,
    CLAN_SORTS,
    clansPage,
    invitePage,
    leavePage,
    type ClanForm,
    type ClanSort,
    type FormErrors,
} from '../views/clans.ts'
import { createView, type View } from '../views/view.ts'
import { errorText } from './errors.ts'
import { paginate } from './leaderboards.ts'
import { orUndefined } from './pages.ts'

const PAGE_SIZE = 50
const text = (c: Ctx) => messages(pickLocale(c.req.header('accept-language')))

export function searchClans(
    clans: ClanSummary[],
    search: string,
    sort: ClanSort
) {
    const needle = search.toLowerCase()
    const found = clans.filter((clan) =>
        [clan.name, clan.tag, clan.leaderName].some((value) =>
            value?.toLowerCase().includes(needle)
        )
    )
    if (sort === 'newest')
        found.sort((a, b) => b.createTime.localeCompare(a.createTime))
    if (sort === 'name') found.sort((a, b) => a.name.localeCompare(b.name))
    // Someone who searches for a tag wants that clan first.
    if (needle)
        found.sort(
            (a, b) =>
                Number(b.tag?.toLowerCase() === needle) -
                Number(a.tag?.toLowerCase() === needle)
        )
    return found
}

async function readClanForm(c: Ctx): Promise<ClanForm> {
    const form = await readForm(c, 'clan_name', 'clan_tag', 'clan_description')
    return {
        name: form.clan_name.trim(),
        tag: form.clan_tag.trim(),
        // Browsers send line breaks as two characters but count them as one.
        description: form.clan_description.replace(/\r\n/g, '\n').trim(),
    }
}

function validateClan(v: View, form: ClanForm): FormErrors<ClanForm> {
    const t = v.t.clans.errors
    const within = (value: string, max: number) =>
        value.length > 0 && value.length <= max
    return {
        ...(!within(form.name, 40) && { name: t.name }),
        ...(!within(form.tag, 3) && { tag: t.tag }),
        ...(!within(form.description, 1000) && { description: t.description }),
    }
}

/** Reads the clan name from an invitation; the API verifies the token. */
export function invitedClan(token: string): string | undefined {
    try {
        const payload = JSON.parse(
            Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8')
        )
        const name = payload.clan?.name
        return typeof name === 'string' ? name : undefined
    } catch {
        return undefined
    }
}

/** Runs a clan action and reports the result on the page shown next. */
async function perform(
    c: Ctx,
    action: () => Promise<unknown>,
    done: string,
    next: { ok: string; failed: string }
) {
    try {
        await action()
    } catch (error) {
        flash(c, 'error', errorText(error, text(c)))
        return c.redirect(next.failed)
    }
    c.var.services.clans.refresh()
    flash(c, 'success', done)
    return c.redirect(next.ok)
}

const loggedIn = new Hono<Env>()
    .use(requireLogin)
    .get('/create', (c) => {
        const { clan } = currentUser(c)
        if (clan) return c.redirect(`/clans/view/${clan.id}`)
        return send(
            c,
            clanFormPage(createView(c), 'create', {
                name: '',
                tag: '',
                description: '',
            })
        )
    })
    .post('/create', async (c) => {
        const view = createView(c)
        const form = await readClanForm(c)
        const errors = validateClan(view, form)
        if (Object.keys(errors).length)
            return send(c, clanFormPage(view, 'create', form, errors), 422)
        try {
            await clanActions(userApi(c)).create(form)
        } catch (error) {
            const message = errorText(error, view.t)
            return send(
                c,
                clanFormPage(view, 'create', form, { form: message }),
                422
            )
        }
        c.var.services.clans.refresh()
        const { clan } = await reloadUser(c)
        flash(c, 'success', view.t.clans.done.created)
        return c.redirect(clan ? `/clans/view/${clan.id}` : '/clans')
    })

    .get('/invite-accept', async (c) => {
        const token = c.req.query('token') ?? ''
        const clanName = invitedClan(token)
        if (!clanName) {
            flash(c, 'error', text(c).clans.errors.invalidInvitation)
            return c.redirect('/clans')
        }
        const { clan } = await reloadUser(c)
        if (clan) {
            flash(c, 'error', text(c).clans.errors.alreadyInClan)
            return c.redirect(`/clans/view/${clan.id}`)
        }
        return send(c, acceptInvitationPage(createView(c), clanName, token))
    })
    .post('/join', async (c) => {
        const { token } = await readForm(c, 'token')
        try {
            await clanActions(userApi(c)).join(token)
        } catch (error) {
            flash(c, 'error', errorText(error, text(c)))
            return c.redirect('/clans')
        }
        c.var.services.clans.refresh()
        const { clan } = await reloadUser(c)
        flash(c, 'success', text(c).clans.done.joined)
        return c.redirect(clan ? `/clans/view/${clan.id}` : '/clans')
    })

    .get('/leave', async (c) => {
        const { clan } = await reloadUser(c)
        if (!clan) return notInClan(c)
        return send(c, leavePage(createView(c), clan))
    })
    .post('/leave', async (c) => {
        const user = await reloadUser(c)
        const { clan } = user
        if (!clan) return notInClan(c)
        const page = `/clans/view/${clan.id}`
        const details = await c.var.services.clans.find(clan.id)
        if (details?.leader?.id === user.id) {
            flash(c, 'error', text(c).clans.errors.leaderCannotLeave)
            return c.redirect(page)
        }
        return perform(
            c,
            async () => {
                await clanActions(userApi(c)).removeMembership(
                    clan.membershipId
                )
                await reloadUser(c)
            },
            text(c).clans.done.left,
            { ok: '/clans', failed: page }
        )
    })

function notInClan(c: Ctx) {
    flash(c, 'error', text(c).clans.errors.notInClan)
    return c.redirect('/clans')
}

/** Finds the visitor's clan, but only if they lead it. */
async function ledClan(c: Ctx) {
    const user = await reloadUser(c)
    if (!user.clan) return { denied: notInClan(c) }
    const clan = await c.var.services.clans.find(user.clan.id)
    if (clan && clan.leader?.id === user.id) return { clan }
    flash(c, 'error', text(c).clans.errors.notLeader)
    return { denied: c.redirect(`/clans/view/${user.clan.id}`) }
}

loggedIn
    .get('/manage', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        return send(
            c,
            clanFormPage(createView(c), 'edit', {
                name: clan.name,
                tag: clan.tag,
                description: clan.description ?? '',
            })
        )
    })
    .post('/update', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        const view = createView(c)
        const form = await readClanForm(c)
        const errors = validateClan(view, form)
        if (Object.keys(errors).length)
            return send(c, clanFormPage(view, 'edit', form, errors), 422)
        try {
            await clanActions(userApi(c)).update(clan.id, form)
        } catch (error) {
            const message = errorText(error, view.t)
            return send(
                c,
                clanFormPage(view, 'edit', form, { form: message }),
                422
            )
        }
        c.var.services.clans.refresh()
        await reloadUser(c)
        flash(c, 'success', view.t.clans.done.updated)
        return c.redirect(`/clans/view/${clan.id}`)
    })
    .post('/destroy', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        const { understood } = await readForm(c, 'understood')
        if (understood !== 'yes') return c.redirect('/clans/manage')
        return perform(
            c,
            async () => {
                await clanActions(userApi(c)).remove(clan.id)
                await reloadUser(c)
            },
            text(c).clans.done.deleted,
            { ok: '/clans', failed: '/clans/manage' }
        )
    })
    .get('/invite', async (c) => {
        const { clan, denied } = await ledClan(c)
        return clan ? send(c, invitePage(createView(c))) : denied
    })
    .post('/invite', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        const view = createView(c)
        const t = view.t.clans.errors
        const name = (await readForm(c, 'invited_player')).invited_player.trim()
        const fail = (error: string) =>
            send(c, invitePage(view, { player: name, error }), 422)

        if (!name) return fail(t.player)
        const player = await findPlayer(c.var.services.api, name)
        if (!player) return fail(t.playerNotFound(name))
        try {
            const token = await clanActions(userApi(c)).invite(
                clan.id,
                player.id
            )
            const link = `${view.config.host}/clans/invite-accept?token=${encodeURIComponent(token)}`
            return send(c, invitePage(view, { player: player.name, link }))
        } catch (error) {
            return fail(errorText(error, view.t))
        }
    })
    .post('/kick/:membershipId{[0-9]+}', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        const page = `/clans/view/${clan.id}`
        return perform(
            c,
            () =>
                clanActions(userApi(c)).removeMembership(
                    Number(c.req.param('membershipId'))
                ),
            text(c).clans.done.kicked,
            { ok: page, failed: page }
        )
    })
    .post('/transfer/:playerId{[0-9]+}', async (c) => {
        const { clan, denied } = await ledClan(c)
        if (!clan) return denied
        const page = `/clans/view/${clan.id}`
        return perform(
            c,
            () =>
                clanActions(userApi(c)).transfer(
                    clan.id,
                    Number(c.req.param('playerId'))
                ),
            text(c).clans.done.transferred,
            { ok: page, failed: page }
        )
    })

export const clanRoutes = new Hono<Env>()
    .get('/clans', async (c) => {
        const search = (c.req.query('q') ?? '').trim().slice(0, 60)
        const sort =
            CLAN_SORTS.find((name) => name === c.req.query('sort')) ?? 'members'
        const clans = await orUndefined(c.var.services.clans.all())
        return send(
            c,
            clansPage(
                createView(c),
                { search, sort },
                clans &&
                    paginate(
                        searchClans(clans, search, sort),
                        c.req.query('page'),
                        PAGE_SIZE
                    )
            )
        )
    })
    .get('/clans/view/:id{[0-9]+}', async (c) => {
        const clan = await c.var.services.clans.find(Number(c.req.param('id')))
        if (!clan) return c.notFound()
        return send(c, clanPage(createView(c), clan))
    })
    // Used by the game client: https://github.com/FAForever/website/issues/459
    .get('/clan/:id{[0-9]+}', (c) =>
        c.redirect(`/clans/view/${c.req.param('id')}`)
    )
    .route('/clans', loggedIn)
