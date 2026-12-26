import { Hono } from 'hono'
import { findPlayer } from '../data/clans.ts'
import { fetchReports, gameExists, submitReport } from '../data/reports.ts'
import {
    readForm,
    reloadUser,
    requireLogin,
    send,
    userApi,
    type Ctx,
    type Env,
} from '../http.ts'
import { ApiError, type FafApi } from '../lib/faf-api.ts'
import * as views from '../views/account.ts'
import { createView } from '../views/view.ts'
import { errorText } from './errors.ts'
import { orUndefined } from './pages.ts'

export const USERNAME = /^[A-Za-z][A-Za-z0-9_-]{2,15}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 6

/** Errors that Steam linking reports back in the address. */
export function callbackErrors(json: string | undefined): string | undefined {
    if (json === undefined) return undefined
    try {
        const errors = JSON.parse(json) as { detail?: string; title?: string }[]
        return errors.flatMap((e) => e.detail ?? e.title ?? []).join(' ')
    } catch {
        return ''
    }
}

const gogToken = (api: FafApi) =>
    api
        .get<{ gogToken: string }>('/users/buildGogProfileToken')
        .then(({ gogToken }) => gogToken)
        .catch((error: unknown) => {
            if (error instanceof ApiError) return undefined
            throw error
        })

const reports = (c: Ctx) => orUndefined(fetchReports(userApi(c)))

export const accountRoutes = new Hono<Env>()
    // Public: answers `true` if the name is free, as it always has.
    .get('/checkUsername', async (c) => {
        const name = c.req.query('username') ?? ''
        const free =
            USERNAME.test(name) && !(await findPlayer(c.var.services.api, name))
        return c.json(free, free ? 200 : 400)
    })
    .use(requireLogin)
    .get('/', async (c) => {
        await reloadUser(c)
        return send(c, views.accountPage(createView(c)))
    })

    .get('/changeUsername', (c) => send(c, views.usernamePage(createView(c))))
    .post('/changeUsername', async (c) => {
        const view = createView(c)
        const t = view.t.account.usernameForm
        const username = (await readForm(c, 'username')).username.trim()
        if (!USERNAME.test(username))
            return send(
                c,
                views.usernamePage(
                    view,
                    { fields: { username: t.invalid } },
                    username
                ),
                422
            )
        try {
            await userApi(c).request('POST', '/users/changeUsername', {
                form: { newUsername: username },
            })
        } catch (error) {
            const outcome = { error: errorText(error, view.t) }
            return send(c, views.usernamePage(view, outcome, username), 422)
        }
        view.user = await reloadUser(c)
        return send(c, views.usernamePage(view, { done: t.done }))
    })

    .get('/changeEmail', (c) => send(c, views.emailPage(createView(c))))
    .post('/changeEmail', async (c) => {
        const view = createView(c)
        const t = view.t.account
        const form = await readForm(c, 'email', 'password')
        const email = form.email.trim()
        const fields = {
            ...(!EMAIL.test(email) && { email: t.emailForm.invalid }),
            ...(!form.password && { password: t.passwordRequired }),
        }
        if (Object.keys(fields).length)
            return send(c, views.emailPage(view, { fields }, email), 422)
        try {
            await userApi(c).request('POST', '/users/changeEmail', {
                form: { newEmail: email, currentPassword: form.password },
            })
        } catch (error) {
            const outcome = { error: errorText(error, view.t) }
            return send(c, views.emailPage(view, outcome, email), 422)
        }
        return send(c, views.emailPage(view, { done: t.emailForm.done }))
    })

    .get('/changePassword', (c) => send(c, views.passwordPage(createView(c))))
    .post('/changePassword', async (c) => {
        const view = createView(c)
        const t = view.t.account
        const form = await readForm(
            c,
            'old_password',
            'password',
            'password_confirm'
        )
        const fields = {
            ...(!form.old_password && { old_password: t.passwordRequired }),
            ...(form.password.length < MIN_PASSWORD && {
                password: t.passwordForm.tooShort,
            }),
            ...(form.password !== form.password_confirm && {
                password_confirm: t.passwordForm.mismatch,
            }),
        }
        if (Object.keys(fields).length)
            return send(c, views.passwordPage(view, { fields }), 422)
        try {
            await userApi(c).request('POST', '/users/changePassword', {
                form: {
                    currentPassword: form.old_password,
                    newPassword: form.password,
                },
            })
        } catch (error) {
            const outcome = { error: errorText(error, view.t) }
            return send(c, views.passwordPage(view, outcome), 422)
        }
        return send(c, views.passwordPage(view, { done: t.passwordForm.done }))
    })

    .get('/link', (c) => {
        const view = createView(c)
        if (c.req.query('done') === undefined)
            return send(c, views.steamPage(view))
        const error = callbackErrors(c.req.query('errors'))
        return send(
            c,
            views.steamPage(
                view,
                error === undefined
                    ? { done: view.t.account.steamPage.done }
                    : { error: error || view.t.common.unknownError }
            )
        )
    })
    // Only asks for the address of Steam's login page; nothing changes yet.
    .get('/connect', async (c) => {
        const view = createView(c)
        try {
            const { steamUrl } = await userApi(c).request<{ steamUrl: string }>(
                'POST',
                '/users/buildSteamLinkUrl',
                {
                    form: {
                        callbackUrl: `${view.config.host}/account/link?done`,
                    },
                }
            )
            return c.redirect(steamUrl)
        } catch (error) {
            const outcome = { error: errorText(error, view.t) }
            return send(c, views.steamPage(view, outcome), 502)
        }
    })

    .get('/linkGog', async (c) =>
        send(c, views.gogPage(createView(c), await gogToken(userApi(c))))
    )
    .post('/linkGog', async (c) => {
        const view = createView(c)
        const t = view.t.account.gogPage
        const name = (await readForm(c, 'gog_username')).gog_username.trim()
        const fail = async (outcome: views.Outcome<'gog_username'>) =>
            send(
                c,
                views.gogPage(view, await gogToken(userApi(c)), outcome, name),
                422
            )
        if (name.length < 3 || name.length > 100)
            return fail({ fields: { gog_username: t.nameInvalid } })
        try {
            await userApi(c).request('POST', '/users/linkToGog', {
                form: { gogUsername: name },
            })
        } catch (error) {
            return fail({ error: errorText(error, view.t) })
        }
        return send(c, views.gogPage(view, undefined, { done: t.done }))
    })

    .get('/resync', (c) => send(c, views.resyncPage(createView(c))))
    .post('/resync', async (c) => {
        const view = createView(c)
        try {
            await userApi(c).request('POST', '/users/resyncAccount')
        } catch (error) {
            const outcome = { error: errorText(error, view.t) }
            return send(c, views.resyncPage(view, outcome), 422)
        }
        const outcome = { done: view.t.account.resync.done }
        return send(c, views.resyncPage(view, outcome))
    })

    .get('/report', async (c) =>
        send(
            c,
            views.reportPage(createView(c), await reports(c), {
                offender: c.req.query('offenders') ?? '',
                game_id: c.req.query('game_id') ?? '',
                game_timecode: '',
                report_description: '',
            })
        )
    )
    .post('/report', async (c) => {
        const view = createView(c)
        const t = view.t.report
        const form = await readForm(
            c,
            'offender',
            'game_id',
            'game_timecode',
            'report_description'
        )
        const offender = form.offender.trim()
        const description = form.report_description.trim()
        const gameId = form.game_id.trim().replace(/^#/, '')
        const fail = async (outcome: views.Outcome<keyof views.ReportForm>) =>
            send(
                c,
                views.reportPage(view, await reports(c), form, outcome),
                422
            )

        const fields = {
            ...(!offender && { offender: t.errors.offender }),
            ...((description.length < 2 || description.length > 2000) && {
                report_description: t.errors.description,
            }),
            ...(!/^\d*$/.test(gameId) && { game_id: t.errors.game }),
        }
        if (Object.keys(fields).length) return fail({ fields })

        const api = userApi(c)
        try {
            const player = await findPlayer(api, offender)
            if (!player)
                return fail({
                    fields: { offender: t.errors.offenderNotFound(offender) },
                })
            if (gameId && !(await gameExists(api, gameId)))
                return fail({
                    fields: { game_id: t.errors.gameNotFound(gameId) },
                })
            await submitReport(api, {
                playerId: player.id,
                gameId,
                time: form.game_timecode.trim(),
                description,
            })
        } catch (error) {
            return fail({ error: errorText(error, view.t) })
        }
        const empty = {
            offender: '',
            game_id: '',
            game_timecode: '',
            report_description: '',
        }
        const outcome = { done: t.done }
        return send(c, views.reportPage(view, await reports(c), empty, outcome))
    })
