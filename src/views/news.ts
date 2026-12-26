import type {
    ContentBlock,
    NewsArticle,
    NewshubItem,
} from '../data/wordpress.ts'
import { excerpt, plainText } from '../data/wordpress-markup.ts'
import { notice } from './components.ts'
import { html, raw } from './html.ts'
import { bareLayout, standardPage } from './layout.ts'
import { LINKS } from './links.ts'
import { formatDate, type View } from './view.ts'

interface Card {
    href: string
    preview: string | null
    title: string
    content: string
    byline: string
}

const cards = (list: Card[]) =>
    html`<ol class="news-list">
        ${list.map(
            (card) =>
                html`<li>
                    <a class="news-card" href="${card.href}">
                        ${card.preview && html`<img src="${card.preview}" alt="" loading="lazy" />`}
                        <div>
                            <h2>${plainText(card.title)}</h2>
                            <p>${excerpt(card.content, 180)}</p>
                            <p class="hint">${card.byline}</p>
                        </div>
                    </a>
                </li>`
        )}
    </ol>`

/** The current items of the news hub, followed by the site's own articles. */
export const newsPage = (
    v: View,
    items: NewshubItem[] | undefined,
    articles: NewsArticle[] | undefined
) => {
    const t = v.t.news
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/community.webp',
        content: [
            !items && !articles && notice('info', t.unavailable),
            items &&
                cards(
                    items.map((item) => ({
                        ...item,
                        href: item.link || '/newshub',
                        byline: formatDate(v, item.date),
                    }))
                ),
            articles?.length
                ? html`<section>
                      <h2>${t.archive}</h2>
                      ${cards(
                          articles.map((article) => ({
                              ...article,
                              href: `/news/${article.slug}`,
                              byline: t.byline(
                                  article.author,
                                  formatDate(v, article.date)
                              ),
                          }))
                      )}
                  </section>`
                : null,
        ],
    })
}

export const articlePage = (v: View, article: NewsArticle) =>
    standardPage(v, {
        title: plainText(article.title),
        description: excerpt(article.content, 160),
        back: [v.t.news.back, '/news'],
        narrow: true,
        content: html`<p class="hint">
                ${v.t.news.byline(article.author, formatDate(v, article.date))}
            </p>
            ${article.media && html`<img class="article-image" src="${article.media}" alt="" />`}
            <article class="prose">${raw(article.content)}</article>`,
    })

/** The start page inside the FAF client. All links open in the browser. */
export const newshubPage = (
    v: View,
    items: NewshubItem[],
    events: ContentBlock | undefined
) => {
    const t = v.t.newshub
    const [first, ...rest] = items
    const link = (label: string, href: string) =>
        html`<a target="_blank" rel="noopener" href="${href}">${label}</a>`
    const site = (path: string) => v.config.host + path
    const item = (entry: NewshubItem, length: number, name: string) =>
        html`<a
            class="${name}"
            target="_blank"
            rel="noopener"
            href="${entry.link || site('/news')}"
        >
            ${entry.preview && html`<img src="${entry.preview}" alt="" />`}
            <div>
                <h2>${plainText(entry.title)}</h2>
                <p>${excerpt(entry.content, length)}</p>
            </div>
        </a>`

    return bareLayout(v, {
        title: t.title,
        body: html`<div class="hub">
            <div class="hub-top">
                ${first && item(first, 400, 'hub-first')}
                <div class="hub-links">
                    ${link(t.support, LINKS.patreon)}
                    ${link(t.discord, v.config.discordUrl)}
                    ${link(t.twitch, LINKS.twitchGame)}
                    ${link(t.youtube, LINKS.youtube)}
                    ${link(t.reportBug, LINKS.bugReport)}
                    ${link(t.submit, LINKS.newsRequest)}
                </div>
            </div>
            <div class="hub-items">
                ${rest.map((entry) => item(entry, 130, 'hub-item'))}
            </div>
            <div class="hub-bottom">
                <nav>
                    <h2>${t.newPlayers}</h2>
                    ${link(t.faq, LINKS.faq)}
                    ${link(t.firstTime, LINKS.beginnerVideo)}
                    ${link(t.guides, LINKS.guides)}
                </nav>
                <nav>
                    <h2>${t.community}</h2>
                    ${link(t.forum, v.config.forumUrl)}
                    ${link(t.statistics, LINKS.statistics)}
                    ${link(t.rules, site('/rules'))}
                </nav>
                <nav>
                    <h2>${t.development}</h2>
                    ${link(t.github, LINKS.gameRepository)}
                    ${link(t.contribute, site('/contribution'))}
                    ${link(t.vaultRules, LINKS.vaultRules)}
                </nav>
                <section>
                    <h2>${t.events}</h2>
                    <div class="events">${raw(events?.content ?? '')}</div>
                </section>
            </div>
        </div>`,
    })
}
