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
import * as views from '../views/account.ts'
import { createView } from '../views/view.ts'
import { errorText } from './errors.ts'
import { orUndefined } from './pages.ts'

const reports = (c: Ctx) => orUndefined(fetchReports(userApi(c)))

export const accountRoutes = new Hono<Env>()
    .use(requireLogin)
    .get('/', async (c) => {
        await reloadUser(c)
        return send(c, views.accountPage(createView(c)))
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
