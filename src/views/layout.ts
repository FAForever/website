import { html, raw, type Html, type Part } from './html.ts'
import { LINKS } from './links.ts'
import type { View } from './view.ts'

interface Page {
    title: string
    description?: string
    body: Html
    /** Path of an image shown beside the page's heading. */
    image?: string
    scripts?: string[]
}

type NavItem = [label: string, href: string]

const navigation = ({ t }: View) => ({
    main: [
        [t.nav.play, '/play'],
        [t.nav.news, '/news'],
        [t.nav.leaderboards, '/leaderboards'],
        [t.nav.clans, '/clans'],
    ] as NavItem[],
    groups: [
        {
            label: t.nav.learn,
            items: [
                [t.nav.tutorials, '/tutorials-guides'],
                [t.nav.campaign, '/campaign-missions'],
                [t.nav.ai, '/ai'],
                [t.nav.changes, '/scfa-vs-faf'],
            ] as NavItem[],
        },
        {
            label: t.nav.community,
            items: [
                [t.nav.creators, '/content-creators'],
                [t.nav.teams, '/faf-teams'],
                [t.nav.contribute, '/contribution'],
                [t.nav.donate, '/donation'],
                [t.nav.rules, '/rules'],
                [t.nav.moderation, '/moderation'],
            ] as NavItem[],
        },
    ],
})

const isCurrent = (v: View, href: string) =>
    v.path === href || v.path.startsWith(`${href}/`)

const navLink = (v: View, [label, href]: NavItem) =>
    html`<a
        href="${href}"
        ${isCurrent(v, href) ? raw('aria-current="page"') : ''}
        >${label}</a
    >`

const accountLinks = (v: View) =>
    v.user
        ? html`<a
              class="nav-user"
              href="/account"
              ${isCurrent(v, '/account') ? raw('aria-current="page"') : ''}
              >${v.user.name}</a
          >`
        : html`<a href="/login?return=${encodeURIComponent(v.path)}"
                  >${v.t.nav.login}</a
              >
              <a
                  class="button button-small"
                  href="${v.config.userServiceUrl}/register"
                  >${v.t.nav.register}</a
              >`

const header = (v: View) => {
    const { main, groups } = navigation(v)
    return html`<header class="site-header">
        <a class="brand" href="/">
            <img
                src="${v.asset('/img/faf.svg')}"
                alt="${v.t.site.name}"
                width="75"
                height="40"
            />
        </a>
        <nav class="nav-wide" aria-label="${v.t.nav.label}">
            ${main.map((item) => navLink(v, item))}
            ${groups.map(
                (group) =>
                    html`<details
                        class="menu"
                        name="nav"
                        ${group.items.some(([, href]) => isCurrent(v, href)) ? raw('data-current') : ''}
                    >
                        <summary>${group.label}</summary>
                        <div class="menu-panel">
                            ${group.items.map((item) => navLink(v, item))}
                        </div>
                    </details>`
            )}
        </nav>
        <div class="nav-account">${accountLinks(v)}</div>
        <details class="menu nav-narrow">
            <summary>${v.t.nav.menu}</summary>
            <nav class="menu-panel" aria-label="${v.t.nav.label}">
                <div class="nav-narrow-main">
                    ${main.map((item) => navLink(v, item))}
                </div>
                ${groups.map(
                    (group) =>
                        html`<div>
                            <p class="nav-narrow-label">${group.label}</p>
                            ${group.items.map((item) => navLink(v, item))}
                        </div>`
                )}
                <div class="nav-narrow-account">${accountLinks(v)}</div>
            </nav>
        </details>
    </header>`
}

const footer = (v: View) => {
    const { t, config } = v
    const column = (title: string, items: NavItem[]) =>
        html`<div>
            <h2>${title}</h2>
            <ul>
                ${items.map(([label, href]) => html`<li><a href="${href}">${label}</a></li>`)}
            </ul>
        </div>`
    return html`<footer class="site-footer">
        <div class="footer-main">
            <div class="footer-brand">
                <a href="/"
                    ><img
                        src="${v.asset('/img/faf.svg')}"
                        alt="${t.site.name}"
                        width="96"
                        height="51"
                        loading="lazy"
                /></a>
                <p>${t.footer.note}</p>
            </div>
            <div class="footer-columns">
                ${column(t.footer.play, [
                    [t.footer.download, '/play'],
                    [t.nav.register, `${config.userServiceUrl}/register`],
                    [
                        t.footer.resetPassword,
                        `${config.userServiceUrl}/recover-account`,
                    ],
                ])}
                ${column(t.footer.community, [
                    [t.footer.discord, config.discordUrl],
                    [t.footer.forum, config.forumUrl],
                    [t.footer.wiki, LINKS.wiki],
                    [t.nav.rules, '/rules'],
                ])}
                ${column(t.footer.follow, [
                    ['YouTube', LINKS.youtube],
                    ['Twitch', LINKS.twitch],
                    ['X', LINKS.x],
                ])}
                ${column(t.footer.project, [
                    ['GitHub', LINKS.github],
                    [t.nav.contribute, '/contribution'],
                    [t.footer.guidelines, '/cg'],
                    [t.nav.donate, '/donation'],
                ])}
            </div>
        </div>
        <ul class="footer-legal">
            <li><a href="/privacy">${t.footer.privacy}</a></li>
            <li><a href="/tos">${t.footer.terms}</a></li>
        </ul>
    </footer>`
}

export const flashMessage = (v: View): Part =>
    v.flash &&
    html`<p
        class="notice notice-${v.flash.kind}"
        role="${v.flash.kind === 'error' ? 'alert' : 'status'}"
    >
        ${v.flash.text}
    </p>`

// The visitor statistics of faforever.com; other deployments are not counted.
const analytics = ({ config }: View): Part =>
    config.production &&
    config.baseDomain === 'faforever.com' &&
    html`<script
        defer
        data-domain="faforever.com"
        src="https://plausible.io/js/script.js"
    ></script>`

const head = (v: View, title: string, page: Page) =>
    html`<head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title}</title>
        <meta
            name="description"
            content="${page.description ?? v.t.site.description}"
        />
        <meta name="theme-color" content="#000000" />
        <meta property="og:title" content="${title}" />
        <meta
            property="og:description"
            content="${page.description ?? v.t.site.description}"
        />
        <meta
            property="og:image"
            content="${v.config.host}${page.image ?? '/img/invasion-1920.webp'}"
        />
        <link
            rel="icon"
            href="/images/favicon-package/favicon.ico"
            sizes="32x32"
        />
        <link
            rel="apple-touch-icon"
            href="/images/favicon-package/apple-touch-icon.png"
        />
        <link rel="manifest" href="/images/favicon-package/site.webmanifest" />
        <link
            rel="preload"
            href="/fonts/saira.woff2"
            as="font"
            type="font/woff2"
            crossorigin
        />
        <link
            rel="preload"
            href="/fonts/plex-latin.woff2"
            as="font"
            type="font/woff2"
            crossorigin
        />
        <link rel="stylesheet" href="${v.asset('/css/site.css')}" />
        <script type="module" src="${v.asset('/js/site.js')}"></script>
        ${(page.scripts ?? []).map((path) => html`<script type="module" src="${v.asset(path)}"></script>`)}
        ${analytics(v)}
    </head>`

/** A complete page with the site's header and footer. */
export const layout = (v: View, page: Page) =>
    html`<!doctype html>
        <html lang="${v.locale}">
            ${head(v, page.title === v.t.site.name ? page.title : `${page.title} · ${v.t.site.name}`, page)}
            <body>
                <a class="skip-link" href="#content"
                    >${v.t.site.skipToContent}</a
                >
                ${header(v)}
                <main id="content">${page.body}</main>
                ${footer(v)}
            </body>
        </html>`

/** A page without header and footer, for the view inside the FAF client. */
export const bareLayout = (v: View, page: Page) =>
    html`<!doctype html>
        <html lang="${v.locale}">
            ${head(v, page.title, page)}
            <body class="bare">
                <main id="content">${page.body}</main>
            </body>
        </html>`

interface Standard extends Omit<Page, 'body'> {
    intro?: string
    /** Shown below the heading, for example the main action. */
    actions?: Part
    /** Path and label of the page one level up. */
    back?: NavItem
    content: Part | Part[]
    /** For forms and texts that should not use the full width. */
    narrow?: boolean
}

/** The banners also come in a smaller size for narrow screens. */
const headImage = (v: View, image: string) => {
    const small = image.replace('.webp', '-1280.webp')
    return html`<img
        class="page-head-image"
        src="${v.asset(image)}"
        ${image.includes('/banner-') ? html`srcset="${v.asset(small)} 1280w, ${v.asset(image)} 2560w" sizes="(max-width: 56rem) 100vw, 60vw"` : ''}
        alt=""
        fetchpriority="high"
    />`
}

/** The usual page: a heading, optionally beside an image, and content below. */
export const standardPage = (v: View, page: Standard) =>
    layout(v, {
        ...page,
        description: page.description ?? page.intro,
        body: html`<div
                class="page-head ${page.image ? 'has-image' : ''} ${page.narrow ? 'is-narrow' : ''}"
            >
                <div class="page-head-text">
                    ${page.back && html`<a class="back-link" href="${page.back[1]}">${page.back[0]}</a>`}
                    <h1>${page.title}</h1>
                    ${page.intro && html`<p class="lead">${page.intro}</p>`}
                    ${page.actions && html`<div class="actions">${page.actions}</div>`}
                </div>
                ${page.image && headImage(v, page.image)}
            </div>
            <div class="page-body ${page.narrow ? 'is-narrow' : ''}">
                ${flashMessage(v)} ${page.content}
            </div>`,
    })
