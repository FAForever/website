import type { Entry } from '../data/leaderboards.ts'
import type { ContentBlock, NewshubItem } from '../data/wordpress.ts'
import { excerpt, plainText } from '../data/wordpress-markup.ts'
import { button, strategicIcon, type IconKind } from './components.ts'
import { html, raw, type Part } from './html.ts'
import { flashMessage, layout } from './layout.ts'
import { formatDate, formatNumber, type View } from './view.ts'

export interface HomeData {
    activePlayers: number | undefined
    news: NewshubItem[] | undefined
    events: ContentBlock[] | undefined
    ladder: Entry[] | undefined
}

const ICONS: IconKind[] = [
    'tank',
    'commander',
    'fighter',
    'destroyer',
    'shield',
    'experimental',
]

const hero = (v: View, data: HomeData) => {
    const t = v.t.home
    return html`<section class="zoom" data-zoom>
        <div class="zoom-stage">
            <canvas
                class="zoom-map"
                data-icons="${v.asset('/img/strategic-icons.png')}"
                aria-hidden="true"
            ></canvas>
            <div class="zoom-view">
                <img
                    src="${v.asset('/img/invasion-1920.webp')}"
                    srcset="
                        ${v.asset('/img/invasion-900.webp')}  900w,
                        ${v.asset('/img/invasion-1920.webp')} 1920w,
                        ${v.asset('/img/invasion.webp')} 3440w
                    "
                    sizes="max(100vw, 60rem)"
                    alt="${t.battlefieldAlt}"
                    fetchpriority="high"
                />
            </div>
            <div class="zoom-near">
                <h1>${t.title}</h1>
                <p class="lead">${t.intro}</p>
                <div class="actions">
                    ${button(t.play, '/play')}
                    <a href="${v.config.discordUrl}">${t.discord}</a>
                </div>
                ${data.activePlayers ? html`<p class="zoom-active">${t.active(formatNumber(v, data.activePlayers))}</p>` : null}
            </div>
            <div class="zoom-far">
                <h2>${t.zoomTitle}</h2>
                <p>${t.zoomText}</p>
                <p class="icon-key-note">${t.zoomKey}</p>
                <ul class="icon-key">
                    ${ICONS.map((kind) => html`<li>${strategicIcon(v, kind)} ${t.icons[kind]}</li>`)}
                </ul>
            </div>
        </div>
    </section>`
}

const news = (v: View, items: NewshubItem[]) =>
    html`<ol class="news-feed">
        ${items.map(
            (item, index) =>
                html`<li>
                    <a
                        class="news-item ${index === 0 ? 'is-first' : ''}"
                        href="${item.link || '/news'}"
                    >
                        ${index === 0 && item.preview && html`<img src="${item.preview}" alt="" />`}
                        <time datetime="${item.date}"
                            >${formatDate(v, item.date)}</time
                        >
                        <div>
                            <h3>${plainText(item.title)}</h3>
                            <p>
                                ${excerpt(item.content, index === 0 ? 320 : 130)}
                            </p>
                        </div>
                    </a>
                </li>`
        )}
    </ol>`

const happening = (v: View, data: HomeData): Part => {
    const t = v.t.home
    const items = data.news?.slice(0, 7) ?? []
    const event = data.events?.[0]
    const ladder = data.ladder?.slice(0, 10) ?? []
    if (!items.length && !event && !ladder.length) return null
    return html`<section class="band happening">
        <div class="happening-news">
            <h2>${t.newsTitle}</h2>
            ${items.length > 0 && news(v, items)}
            <a class="more-link" href="/news">${t.newsArchive}</a>
        </div>
        <aside>
            ${
                ladder.length > 0 &&
                html`<h2>${t.ladderTitle}</h2>
                    <ol class="mini-ladder">
                        ${ladder.map((entry) => html`<li><span>${entry.label}</span> <strong>${Math.round(entry.rating)}</strong></li>`)}
                    </ol>
                    <a class="more-link" href="/leaderboards"
                        >${t.ladderMore}</a
                    >`
            }
            ${
                event &&
                html`<h2>${t.eventsTitle}</h2>
                    <div class="events">${raw(event.content)}</div>`
            }
        </aside>
    </section>`
}

export const homePage = (v: View, data: HomeData) => {
    const t = v.t.home
    return layout(v, {
        title: t.title,
        scripts: ['/js/zoom.js'],
        body: html`${v.flash && html`<div class="band band-notice">${flashMessage(v)}</div>`}
            ${hero(v, data)} ${happening(v, data)}
            <section class="modes">
                <img
                    src="${v.asset('/img/fortress.webp')}"
                    alt="${t.modesAlt}"
                    loading="lazy"
                />
                <div>
                    <h2>${t.modesTitle}</h2>
                    <dl>
                        ${t.modes.map(
                            (mode) =>
                                html`<dt>${mode.name}</dt>
                                    <dd>
                                        ${mode.text}
                                        <a href="${mode.link}">${mode.label}</a>
                                    </dd>`
                        )}
                    </dl>
                </div>
            </section>
            <section class="band">
                <h2>${t.factionsTitle}</h2>
                <ul class="factions">
                    ${(
                        Object.keys(t.factions) as (keyof typeof t.factions)[]
                    ).map(
                        (key) =>
                            html`<li>
                                <img
                                    src="${v.asset(`/img/faction-${key}.svg`)}"
                                    alt=""
                                    width="48"
                                    height="48"
                                    loading="lazy"
                                />
                                <h3>${t.factions[key].name}</h3>
                                <p>${t.factions[key].text}</p>
                            </li>`
                    )}
                </ul>
            </section>`,
    })
}
