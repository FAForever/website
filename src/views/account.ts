import { button, field, notice } from './components.ts'
import { html, type Html, type Part } from './html.ts'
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
    const group = (title: string, items: [string, string, string][]) =>
        html`<section>
            <h2>${title}</h2>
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
            group(t.game, [
                [t.steam, t.steamText, '/account/link'],
                [t.gog, t.gogText, '/account/linkGog'],
            ]),
            group(t.community, [
                clan
                    ? [t.clan(clan.name), t.clanText, `/clans/view/${clan.id}`]
                    : [v.t.clans.create, t.createClanText, '/clans/create'],
                [t.report, t.reportText, '/account/report'],
            ]),
            group(t.profile, [
                [t.username, t.usernameText, '/account/changeUsername'],
                [t.email, t.emailText, '/account/changeEmail'],
                [t.password, t.passwordText, '/account/changePassword'],
            ]),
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

export const usernamePage = (
    v: View,
    outcome: Outcome<'username'> = {},
    username = ''
) => {
    const t = v.t.account.usernameForm
    return formPage(
        v,
        {
            title: v.t.account.username,
            intro: `${v.t.account.usernameText} ${t.intro}`,
            action: '/account/changeUsername',
            submit: t.action,
        },
        outcome,
        [
            html`<p>${t.rules} <a href="/rules">${v.t.play.nextRules}</a></p>`,
            field(v, {
                name: 'username',
                label: t.label,
                value: username,
                hint: t.hint,
                error: outcome.fields?.username,
                minLength: 3,
                maxLength: 16,
                autocomplete: 'username',
                checkUsername: t.taken,
            }),
        ]
    )
}

export const emailPage = (
    v: View,
    outcome: Outcome<'email' | 'password'> = {},
    email = ''
) => {
    const t = v.t.account.emailForm
    return formPage(
        v,
        {
            title: v.t.account.email,
            action: '/account/changeEmail',
            submit: t.action,
        },
        outcome,
        [
            field(v, {
                name: 'email',
                type: 'email',
                label: t.label,
                value: email,
                error: outcome.fields?.email,
                autocomplete: 'email',
            }),
            field(v, {
                name: 'password',
                type: 'password',
                label: t.password,
                error: outcome.fields?.password,
                autocomplete: 'current-password',
            }),
        ]
    )
}

export const passwordPage = (
    v: View,
    outcome: Outcome<'old_password' | 'password' | 'password_confirm'> = {}
) => {
    const t = v.t.account.passwordForm
    return formPage(
        v,
        {
            title: v.t.account.password,
            action: '/account/changePassword',
            submit: t.action,
        },
        outcome,
        [
            field(v, {
                name: 'old_password',
                type: 'password',
                label: t.current,
                error: outcome.fields?.old_password,
                autocomplete: 'current-password',
            }),
            field(v, {
                name: 'password',
                type: 'password',
                label: t.next,
                hint: t.hint,
                error: outcome.fields?.password,
                minLength: 6,
                autocomplete: 'new-password',
            }),
            field(v, {
                name: 'password_confirm',
                type: 'password',
                label: t.repeat,
                error: outcome.fields?.password_confirm,
                minLength: 6,
                autocomplete: 'new-password',
            }),
        ]
    )
}

const screenshots = (v: View, step: string, names: string[]) =>
    html`<details class="disclosure">
        <summary>${v.t.account.showScreenshots}</summary>
        ${names.map(
            (name, index) =>
                html`<img
                    src="${v.asset(`/img/link-${name}.webp`)}"
                    alt="${v.t.account.screenshotAlt(step, index + 1)}"
                    loading="lazy"
                />`
        )}
    </details>`

const step = (title: string, text: string, rest: Part = null): Html =>
    html`<li>
        <h2>${title}</h2>
        <p>${text}</p>
        ${rest}
    </li>`

const why = (v: View) =>
    html`<section class="callout">
        <h2>${v.t.account.why}</h2>
        <p>${v.t.account.whyText}</p>
    </section>`

export const steamPage = (v: View, outcome: Outcome = {}) => {
    const t = v.t.account.steamPage
    return standardPage(v, {
        title: v.t.account.steam,
        intro: t.intro,
        back: [v.t.account.back, '/account'],
        narrow: true,
        content: html`${outcomeNotice(outcome)}
        ${
            !outcome.done &&
            html`<ol class="steps">
                    ${step(t.stepPublic, t.stepPublicText, screenshots(v, t.stepPublic, ['steamPublic', 'steamEditProfile', 'steamSettings']))}
                    ${step(t.stepLink, t.stepLinkText, html`${button(t.action, '/account/connect')}`)}
                    ${step(t.stepPrivate, t.stepPrivateText)}
                </ol>
                <details class="disclosure">
                    <summary>${t.troubleTitle}</summary>
                    <p>${t.troubleText}</p>
                    ${['steamBrowserGames', 'steamBrowserGameSettings'].map(
                        (name, index) =>
                            html`<img
                                src="${v.asset(`/img/link-${name}.webp`)}"
                                alt="${v.t.account.screenshotAlt(t.troubleTitle, index + 1)}"
                                loading="lazy"
                            />`
                    )}
                </details>`
        }
        ${why(v)}`,
    })
}

export const gogPage = (
    v: View,
    token: string | undefined,
    outcome: Outcome<'gog_username'> = {},
    username = ''
) => {
    const t = v.t.account.gogPage
    return standardPage(v, {
        title: v.t.account.gog,
        intro: t.intro,
        back: [v.t.account.back, '/account'],
        narrow: true,
        content: html`${outcomeNotice(outcome)}
        ${
            !outcome.done &&
            html`<ol class="steps">
                ${step(t.stepPublic, t.stepPublicText, screenshots(v, t.stepPublic, ['gog1', 'gog2', 'gog3']))}
                ${step(
                    t.stepCode,
                    t.stepCodeText,
                    html`${token ? html`<p><code class="code">${token}</code></p>` : notice('error', t.noCode)}
                    ${screenshots(v, t.stepCode, ['gog4', 'gog5', 'gog6'])}`
                )}
                <li>
                    <h2>${t.stepName}</h2>
                    <form method="post" action="/account/linkGog">
                        ${field(v, { name: 'gog_username', label: t.name, value: username, error: outcome.fields?.gog_username, minLength: 3, maxLength: 100 })}
                        <button class="button">${t.action}</button>
                    </form>
                </li>
                ${step(t.stepPrivate, t.stepPrivateText)}
            </ol>`
        }
        ${why(v)}`,
    })
}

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
