import {
    LEAGUES,
    type LeagueName,
    type Placement,
    type Season,
    type Tier,
} from '../data/leagues.ts'
import { notice, pagination } from './components.ts'
import { html, raw } from './html.ts'
import { standardPage } from './layout.ts'
import { boardTabs, modeTabs } from './leaderboards.ts'
import { formatDate, formatNumber, type View } from './view.ts'

export interface LeagueQuery {
    league: LeagueName
    /** Empty for all divisions. */
    division: string
    search: string
}

export interface LeagueResult {
    seasons: Season[]
    season: Season
    /** The divisions of the season, the highest first, with their players. */
    divisions: { name: string; players: number }[]
    placed: number
    rows: Placement[]
    page: number
    pages: number
}

/** A division the catalogue does not know is shown by its own name. */
const divisionName = (v: View, key: string) =>
    v.t.leagues.divisions[key] ?? key.charAt(0).toUpperCase() + key.slice(1)

const tierName = (v: View, tier: Tier) =>
    v.t.leagues.tier(
        divisionName(v, tier.division),
        // The highest division is not divided any further.
        tier.division === 'grandmaster' ? '' : tier.subdivision
    )

const table = (v: View, rows: Placement[]) => {
    const t = v.t.leagues
    return html`<div class="table-scroll">
        <table class="ladder">
            <thead>
                <tr>
                    <th class="number">${v.t.leaderboards.rank}</th>
                    <th>${v.t.leaderboards.player}</th>
                    <th>${t.division}</th>
                    <th class="number">${t.score}</th>
                    <th class="number">${v.t.leaderboards.games}</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(
                    (row) =>
                        html`<tr
                            ${row.player === v.user?.name ? raw('class="is-me"') : ''}
                        >
                            <td
                                class="number rank ${row.rank <= 3 ? `rank-${row.rank}` : ''}"
                            >
                                ${row.rank}
                            </td>
                            <th scope="row">${row.player}</th>
                            <td>
                                <span class="tier">
                                    ${row.tier.image && html`<img src="${row.tier.image}" alt="" width="32" height="32" loading="lazy" />`}
                                    ${tierName(v, row.tier)}
                                </span>
                            </td>
                            <td class="number rating">${row.score}</td>
                            <td class="number">
                                ${formatNumber(v, row.games)}
                            </td>
                        </tr>`
                )}
            </tbody>
        </table>
    </div>`
}

export const leaguePage = (
    v: View,
    query: LeagueQuery,
    result: LeagueResult | undefined
) => {
    const t = v.t.leagues
    const filters = (r: LeagueResult) =>
        html`<form class="filters" method="get" data-autosubmit>
            <input type="hidden" name="board" value="${query.league}" />
            <div class="field">
                <label for="q">${v.t.leaderboards.findPlayer}</label>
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
                <label for="division">${t.division}</label>
                <select id="division" name="division">
                    <option value="">${t.allDivisions}</option>
                    ${r.divisions.map(
                        ({ name, players }) =>
                            html`<option
                                value="${name}"
                                ${name === query.division ? raw('selected') : ''}
                            >
                                ${t.divisionOption(
                                    divisionName(v, name),
                                    formatNumber(v, players)
                                )}
                            </option>`
                    )}
                </select>
            </div>
            <div class="field">
                <label for="season">${t.season}</label>
                <select id="season" name="season">
                    ${r.seasons.map(
                        (season) =>
                            html`<option
                                value="${season.number}"
                                ${season.id === r.season.id ? raw('selected') : ''}
                            >
                                ${t.seasonNumber(season.number)}
                            </option>`
                    )}
                </select>
            </div>
            <button class="button button-secondary">
                ${v.t.common.search}
            </button>
        </form>`

    const content = (r: LeagueResult) => [
        filters(r),
        html`<p class="hint">
            ${t.summary(
                formatNumber(v, r.placed),
                formatDate(v, r.season.start),
                formatDate(v, r.season.end)
            )}
        </p>`,
        r.rows.length > 0
            ? html`${[
                  table(v, r.rows),
                  pagination(v, r.page, r.pages, {
                      board: query.league,
                      season: String(r.season.number),
                      ...(query.division && { division: query.division }),
                      ...(query.search && { q: query.search }),
                  }),
              ]}`
            : notice('info', query.search ? t.notFound(query.search) : t.empty),
    ]

    return standardPage(v, {
        title: t.title,
        image: '/img/campaign-seraphim.webp',
        content: [
            modeTabs(v, 'leagues', query.league),
            boardTabs(v, LEAGUES, query.league),
            ...(result ? content(result) : [notice('info', t.unavailable)]),
        ],
    })
}
