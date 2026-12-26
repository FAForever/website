import { field, notice } from './components.ts'
import { html, type Part } from './html.ts'
import { standardPage } from './layout.ts'
import { LINKS } from './links.ts'
import { formatDate, type View } from './view.ts'

/** The outcome of a submitted form. */
export interface Outcome<K extends string = never> {
    done?: string
    error?: string
    fields?: Partial<Record<K, string>>
}

export const accountPage = (v: View) => {
    const t = v.t.account
    const clan = v.user?.clan
    const ucp = `${v.config.userServiceUrl}/ucp`
    const group = (
        title: string,
        items: [string, string, string][],
        hint?: string
    ) =>
        html`<section>
            <h2>${title}</h2>
            ${hint && html`<p class="hint">${hint}</p>`}
            <ul class="link-list">
                ${items.map(
                    ([label, text, href]) =>
                        html`<li>
                            <a class="link-row-item" href="${href}"
                                ><strong>${label}</strong
                                ><span>${text}</span></a
                            >
                        </li>`
                )}
            </ul>
        </section>`
    return standardPage(v, {
        title: t.title,
        intro: t.greeting(v.user?.name ?? ''),
        actions: html`<form method="post" action="/logout">
            <button class="button button-secondary">${t.logout}</button>
        </form>`,
        content: [
            group(t.community, [
                clan
                    ? [t.clan(clan.name), t.clanText, `/clans/view/${clan.id}`]
                    : [v.t.clans.create, t.createClanText, '/clans/create'],
                [t.report, t.reportText, '/account/report'],
            ]),
            group(
                t.profile,
                [
                    [t.link, t.linkText, `${ucp}/linking`],
                    [t.username, t.usernameText, `${ucp}/username`],
                    [t.email, t.emailText, `${ucp}/email`],
                    [t.password, t.passwordText, `${ucp}/password`],
                ],
                t.profileHint
            ),
        ],
    })
}

const outcomeNotice = (outcome: Outcome<any>): Part =>
    outcome.done
        ? html`<p class="notice notice-success" role="status">
              ${outcome.done}
          </p>`
        : outcome.error && notice('error', outcome.error)

const formPage = (
    v: View,
    page: { title: string; intro?: string; action: string; submit: string },
    outcome: Outcome<any>,
    fields: Part[]
) =>
    standardPage(v, {
        title: page.title,
        intro: page.intro,
        back: [v.t.account.back, '/account'],
        narrow: true,
        content: html`${outcomeNotice(outcome)}
        ${
            !outcome.done &&
            html`<form method="post" action="${page.action}">
                ${fields}
                <button class="button">${page.submit}</button>
            </form>`
        }`,
    })

export const resyncPage = (v: View, outcome: Outcome = {}) => {
    const t = v.t.account.resync
    return formPage(
        v,
        {
            title: t.title,
            intro: t.text,
            action: '/account/resync',
            submit: t.action,
        },
        outcome,
        []
    )
}

export interface Report {
    id: string
    created: string
    offenders: string[]
    game: string | undefined
    description: string
    moderator: string | undefined
    notice: string | null
    status: string
}

export interface ReportForm {
    offender: string
    report_description: string
    game_id: string
    game_timecode: string
}

export const reportPage = (
    v: View,
    reports: Report[] | undefined,
    values: ReportForm,
    outcome: Outcome<keyof ReportForm> = {}
) => {
    const t = v.t.report
    const empty = v.t.common.notAvailable
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        back: [v.t.account.back, '/account'],
        content: html`${outcomeNotice(outcome)}
            <form class="report-form" method="post" action="/account/report">
                ${field(v, { name: 'offender', label: t.offender, value: values.offender, hint: v.t.common.nameSuggestionsHint, error: outcome.fields?.offender, maxLength: 50, suggestPlayers: true })}
                ${field(v, { name: 'game_id', label: t.game, value: values.game_id, hint: t.gameHint, error: outcome.fields?.game_id, required: false, maxLength: 12 })}
                ${field(v, { name: 'game_timecode', label: t.time, value: values.game_timecode, hint: t.timeHint, required: false, maxLength: 40 })}
                ${field(v, { name: 'report_description', label: t.description, value: values.report_description, hint: t.descriptionHint, error: outcome.fields?.report_description, maxLength: 2000, rows: 8 })}
                <button class="button">${t.action}</button>
            </form>
            <p class="hint">
                ${t.bugs} <a href="${LINKS.techSupport}">${t.bugsForum}</a>,
                <a href="${LINKS.gameRepository}/issues">${t.bugsGithub}</a>
            </p>
            <h2>${t.listTitle}</h2>
            ${
                !reports
                    ? notice('info', t.listUnavailable)
                    : reports.length === 0
                      ? html`<p>${t.listEmpty}</p>`
                      : html`<div class="table-scroll">
                            <table class="reports">
                                <thead>
                                    <tr>
                                        <th>${t.created}</th>
                                        <th>${t.offenders}</th>
                                        <th>${t.gameColumn}</th>
                                        <th>${t.description}</th>
                                        <th>${t.moderator}</th>
                                        <th>${t.notice}</th>
                                        <th>${t.status}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${reports.map(
                                        (report) =>
                                            html`<tr>
                                                <td>
                                                    ${formatDate(v, report.created)}
                                                </td>
                                                <td>
                                                    ${report.offenders.join(', ')}
                                                </td>
                                                <td>${report.game ?? empty}</td>
                                                <td>${report.description}</td>
                                                <td>
                                                    ${report.moderator ?? empty}
                                                </td>
                                                <td>
                                                    ${report.notice || empty}
                                                </td>
                                                <td>
                                                    <span
                                                        class="status status-${report.status.toLowerCase()}"
                                                        >${t.statuses[report.status] ?? report.status}</span
                                                    >
                                                </td>
                                            </tr>`
                                    )}
                                </tbody>
                            </table>
                        </div>`
            }`,
    })
}
