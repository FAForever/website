import type { Clan, ClanSummary, Member } from '../data/clans.ts'
import { button, field, linkify, notice, pagination } from './components.ts'
import { html, raw, type Part } from './html.ts'
import { standardPage } from './layout.ts'
import { formatDate, formatNumber, type View } from './view.ts'

export const CLAN_SORTS = ['members', 'newest', 'name'] as const
export type ClanSort = (typeof CLAN_SORTS)[number]

export const clansPage = (
    v: View,
    query: { search: string; sort: ClanSort },
    result:
        | { rows: ClanSummary[]; total: number; page: number; pages: number }
        | undefined
) => {
    const t = v.t.clans
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/campaign-coalition.webp',
        actions: v.user?.clan
            ? button(t.mine, `/clans/view/${v.user.clan.id}`)
            : button(t.create, '/clans/create'),
        content: html`<form class="filters" method="get" data-autosubmit>
                <div class="field">
                    <label for="q">${t.find}</label>
                    <input
                        type="search"
                        id="q"
                        name="q"
                        value="${query.search}"
                        maxlength="60"
                        autocomplete="off"
                    />
                </div>
                <div class="field">
                    <label for="sort">${t.sort}</label>
                    <select id="sort" name="sort">
                        ${CLAN_SORTS.map(
                            (sort) =>
                                html`<option
                                    value="${sort}"
                                    ${sort === query.sort ? raw('selected') : ''}
                                >
                                    ${t.sorts[sort]}
                                </option>`
                        )}
                    </select>
                </div>
                <button class="button button-secondary">
                    ${v.t.common.search}
                </button>
            </form>
            ${
                !result
                    ? notice('info', t.unavailable)
                    : result.rows.length === 0
                      ? notice('info', t.notFound(query.search))
                      : html`<p class="hint">
                                ${t.count(formatNumber(v, result.total))}
                            </p>
                            <ul class="clan-list">
                                ${result.rows.map(
                                    (clan) =>
                                        html`<li>
                                            <a
                                                class="clan-row"
                                                href="/clans/view/${clan.id}"
                                            >
                                                <span class="clan-tag"
                                                    >${clan.tag}</span
                                                >
                                                <strong>${clan.name}</strong>
                                                <span class="clan-leader"
                                                    ><span class="hint"
                                                        >${t.leader}</span
                                                    >
                                                    ${clan.leaderName}</span
                                                >
                                                <span class="clan-size"
                                                    ><span class="hint"
                                                        >${t.members}</span
                                                    >
                                                    ${clan.population}</span
                                                >
                                            </a>
                                        </li>`
                                )}
                            </ul>
                            ${pagination(v, result.page, result.pages, {
                                ...(query.search && { q: query.search }),
                                sort: query.sort,
                            })}`
            }`,
    })
}

export const clanPage = (v: View, clan: Clan) => {
    const t = v.t.clans
    const isMember = v.user?.clan?.id === clan.id
    const isLeader = v.user !== undefined && v.user.id === clan.leader?.id
    const manage = (member: Member): Part =>
        member.id !== v.user?.id &&
        html`<form
                method="post"
                action="/clans/transfer/${member.id}"
                data-confirm="${t.makeLeaderConfirm(member.name)}"
            >
                <button
                    class="link-button"
                    aria-label="${t.makeLeaderLabel(member.name)}"
                >
                    ${t.makeLeader}
                </button>
            </form>
            <form
                method="post"
                action="/clans/kick/${member.membershipId}"
                data-confirm="${t.kickConfirm(member.name)}"
            >
                <button
                    class="link-button is-danger"
                    aria-label="${t.kickLabel(member.name)}"
                >
                    ${t.kick}
                </button>
            </form>`

    return standardPage(v, {
        title: clan.name,
        back: [t.title, '/clans'],
        actions: isLeader
            ? html`${button(t.invite, '/clans/invite')}
              ${button(t.edit, '/clans/manage', true)}`
            : isMember && button(t.leave, '/clans/leave', true),
        content: html`<div class="clan">
            <aside>
                <p class="clan-tag clan-tag-large">${clan.tag}</p>
                <dl class="facts">
                    <dt>${t.leader}</dt>
                    <dd>${clan.leader?.name ?? v.t.common.notAvailable}</dd>
                    <dt>${t.founder}</dt>
                    <dd>${clan.founderName ?? v.t.common.notAvailable}</dd>
                    <dt>${t.founded}</dt>
                    <dd>${formatDate(v, clan.createTime)}</dd>
                    <dt>${t.joining}</dt>
                    <dd>
                        ${clan.requiresInvitation ? t.byInvitation : t.open}
                    </dd>
                </dl>
            </aside>
            <div>
                <div class="clan-description">
                    ${clan.description ? linkify(clan.description) : t.noDescription}
                </div>
                <h2>${t.members} (${clan.members.length})</h2>
                <div class="table-scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>${v.t.leaderboards.player}</th>
                                <th>${t.joined}</th>
                                ${isLeader && html`<th>${t.actions}</th>`}
                            </tr>
                        </thead>
                        <tbody>
                            ${clan.members.map(
                                (member) =>
                                    html`<tr>
                                        <th scope="row">${member.name}</th>
                                        <td>
                                            ${formatDate(v, member.joinedAt)}
                                        </td>
                                        ${isLeader && html`<td class="row-actions">${manage(member)}</td>`}
                                    </tr>`
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>`,
    })
}

export interface ClanForm {
    name: string
    tag: string
    description: string
}
export type FormErrors<T> = Partial<Record<keyof T | 'form', string>>

export const clanFormPage = (
    v: View,
    mode: 'create' | 'edit',
    values: ClanForm,
    errors: FormErrors<ClanForm> = {}
) => {
    const t = v.t.clans
    const editing = mode === 'edit'
    return standardPage(v, {
        title: editing ? t.form.editTitle : t.form.createTitle,
        intro: editing ? undefined : t.form.createIntro,
        back: editing
            ? [t.mine, `/clans/view/${v.user?.clan?.id}`]
            : [t.title, '/clans'],
        narrow: true,
        content: html`${errors.form && notice('error', errors.form)}
            <form
                method="post"
                action="${editing ? '/clans/update' : '/clans/create'}"
            >
                ${field(v, { name: 'clan_name', label: t.form.name, value: values.name, error: errors.name, maxLength: 40 })}
                ${field(v, { name: 'clan_tag', label: t.form.tag, value: values.tag, error: errors.tag, hint: t.form.tagHint, maxLength: 3 })}
                ${field(v, { name: 'clan_description', label: t.form.description, value: values.description, error: errors.description, hint: t.form.descriptionHint, maxLength: 1000, rows: 10 })}
                <button class="button">
                    ${editing ? t.form.editAction : t.form.createAction}
                </button>
            </form>
            ${
                editing &&
                html`<section class="danger">
                    <h2>${t.deleteTitle}</h2>
                    <p>${t.deleteText}</p>
                    <form method="post" action="/clans/destroy">
                        <label class="checkbox"
                            ><input
                                type="checkbox"
                                name="understood"
                                value="yes"
                                required
                            />
                            ${t.deleteUnderstood}</label
                        >
                        <button class="button button-danger">
                            ${t.deleteAction}
                        </button>
                    </form>
                </section>`
            }`,
    })
}

export const invitePage = (
    v: View,
    state: { player?: string; error?: string; link?: string } = {}
) => {
    const t = v.t.clans
    return standardPage(v, {
        title: t.inviteTitle,
        intro: t.inviteIntro,
        back: [t.mine, `/clans/view/${v.user?.clan?.id}`],
        narrow: true,
        content: html`${
                state.link &&
                html`<div class="notice notice-success" role="status">
                    <label for="invitation"
                        >${t.inviteReady(state.player ?? '')}</label
                    >
                    <div class="copy">
                        <input id="invitation" readonly value="${state.link}" />
                        <button
                            class="button"
                            type="button"
                            data-copy="invitation"
                            data-copied="${t.copied}"
                            hidden
                        >
                            ${t.copy}
                        </button>
                    </div>
                </div>`
            }
            <form method="post" action="/clans/invite">
                ${field(v, { name: 'invited_player', label: t.invitePlayer, value: state.link ? '' : state.player, error: state.error, hint: v.t.common.nameSuggestionsHint, maxLength: 40, suggestPlayers: true })}
                <button class="button">${t.inviteAction}</button>
            </form>`,
    })
}

const confirmPage = (
    v: View,
    title: string,
    text: string,
    form: Part,
    back: [string, string]
) => standardPage(v, { title, intro: text, back, narrow: true, content: form })

export const acceptInvitationPage = (v: View, clan: string, token: string) =>
    confirmPage(
        v,
        v.t.clans.acceptTitle(clan),
        v.t.clans.acceptText,
        html`<form method="post" action="/clans/join">
            <input type="hidden" name="token" value="${token}" />
            <button class="button">${v.t.clans.acceptAction}</button>
        </form>`,
        [v.t.clans.title, '/clans']
    )

export const leavePage = (v: View, clan: { id: number; name: string }) =>
    confirmPage(
        v,
        v.t.clans.leaveTitle(clan.name),
        v.t.clans.leaveText,
        html`<form method="post" action="/clans/leave">
            <button class="button button-danger">
                ${v.t.clans.leaveAction}
            </button>
        </form>`,
        [clan.name, `/clans/view/${clan.id}`]
    )
