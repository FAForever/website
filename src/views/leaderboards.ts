import {
    LEADERBOARDS,
    type Entry,
    type LeaderboardName,
} from '../data/leaderboards.ts'
import { notice, pagination } from './components.ts'
import { html, raw } from './html.ts'
import { standardPage } from './layout.ts'
import { formatDate, formatNumber, type View } from './view.ts'

export const MONTH_OPTIONS = [1, 3, 6, 12] as const

export interface LeaderboardQuery {
    board: LeaderboardName
    months: (typeof MONTH_OPTIONS)[number]
    search: string
}

export interface LeaderboardResult {
    rows: (Entry & { rank: number })[]
    total: number
    page: number
    pages: number
}

/** Switches between ratings and leagues, keeping the board if both have it. */
export const modeTabs = (
    v: View,
    current: 'rating' | 'leagues',
    board: LeaderboardName
) => {
    const t = v.t.leaderboards
    const link = (mode: typeof current, label: string, href: string) =>
        html`<a
            href="${href}${board === 'global' ? '' : `?board=${board}`}"
            ${mode === current ? raw('aria-current="page"') : ''}
            >${label}</a
        >`
    return html`<nav class="modes-switch" aria-label="${t.modesLabel}">
        ${link('rating', t.byRating, '/leaderboards')}
        ${link('leagues', t.byLeague, '/leaderboards/leagues')}
    </nav>`
}

export const boardTabs = (
    v: View,
    boards: LeaderboardName[],
    current: LeaderboardName,
    parameters: Record<string, string> = {}
) =>
    html`<nav class="tabs" aria-label="${v.t.leaderboards.boardsLabel}">
        ${boards.map(
            (board) =>
                html`<a
                    href="?${new URLSearchParams({ board, ...parameters }).toString()}"
                    ${board === current ? raw('aria-current="page"') : ''}
                    >${v.t.leaderboards.boards[board]}</a
                >`
        )}
    </nav>`

export const leaderboardPage = (
    v: View,
    query: LeaderboardQuery,
    result: LeaderboardResult | undefined
) => {
    const t = v.t.leaderboards
    const parameters = {
        board: query.board,
        months: String(query.months),
        ...(query.search && { q: query.search }),
    }
    const table = ({ rows, page, pages }: LeaderboardResult) =>
        html`<div class="table-scroll">
                <table class="ladder">
                    <thead>
                        <tr>
                            <th class="number">${t.rank}</th>
                            <th>${t.player}</th>
                            <th class="number">${t.rating}</th>
                            <th class="number">${t.games}</th>
                            <th class="number">${t.lastGame}</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.map((row) => {
                            return html`<tr
                                ${row.label === v.user?.name ? raw('class="is-me"') : ''}
                            >
                                <td
                                    class="number rank ${row.rank <= 3 ? `rank-${row.rank}` : ''}"
                                >
                                    ${row.rank}
                                </td>
                                <th scope="row">${row.label}</th>
                                <td class="number rating">
                                    ${Math.round(row.rating)}
                                </td>
                                <td class="number">
                                    ${formatNumber(v, row.totalgames)}
                                </td>
                                <td class="number last-game">
                                    ${formatDate(v, row.date)}
                                </td>
                            </tr>`
                        })}
                    </tbody>
                </table>
            </div>
            ${pagination(v, page, pages, parameters)}`

    return standardPage(v, {
        title: t.title,
        image: '/img/campaign-seraphim.webp',
        content: html`${modeTabs(v, 'rating', query.board)}
            ${boardTabs(v, LEADERBOARDS, query.board, { months: parameters.months })}
            <form class="filters" method="get" data-autosubmit>
                <input type="hidden" name="board" value="${query.board}" />
                <div class="field">
                    <label for="q">${t.findPlayer}</label>
                    <input
                        type="search"
                        id="q"
                        name="q"
                        value="${query.search}"
                        maxlength="40"
                        autocomplete="off"
                    />
                </div>
                <div class="field">
                    <label for="months">${t.activity}</label>
                    <select id="months" name="months">
                        ${MONTH_OPTIONS.map(
                            (months) =>
                                html`<option
                                    value="${months}"
                                    ${months === query.months ? raw('selected') : ''}
                                >
                                    ${t.months[months]}
                                </option>`
                        )}
                    </select>
                </div>
                <button class="button button-secondary">
                    ${v.t.common.search}
                </button>
            </form>
            ${result && html`<p class="hint">${t.count(formatNumber(v, result.total))}. ${t.globalHint}</p>`}
            ${
                !result
                    ? notice('info', t.unavailable)
                    : result.rows.length > 0
                      ? table(result)
                      : notice(
                            'info',
                            query.search ? t.notFound(query.search) : t.empty
                        )
            }`,
    })
}
