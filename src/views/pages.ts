import type { ClientRelease } from '../data/client-release.ts'
import { RELEASES_PAGE } from '../data/client-release.ts'
import { BOARD, TEAMS } from '../data/teams.ts'
import { CREATOR_GROUPS, type ActiveCreator } from '../data/creators.ts'
import { button, notice } from './components.ts'
import { html, raw, type Part } from './html.ts'
import { standardPage } from './layout.ts'
import { LINKS } from './links.ts'
import { formatDate, type View } from './view.ts'

const linkCard = (title: string, text: string, href: string) =>
    html`<li>
        <a class="link-row-item" href="${href}"
            ><strong>${title}</strong><span>${text}</span></a
        >
    </li>`

export const playPage = (v: View, release: ClientRelease | undefined) => {
    const t = v.t.play
    const d = t.download
    const download = (
        platform: 'windows' | 'linux',
        label: string,
        secondary: boolean
    ): Part => {
        const file = release?.[platform]
        return (
            file &&
            html`<div class="download" data-platform="${platform}">
                <a
                    class="button ${secondary ? 'button-secondary' : ''}"
                    href="${file.url}"
                    >${label}</a
                >
                <span class="hint"
                    >${d.meta(release.version, file.megabytes)}</span
                >
            </div>`
        )
    }

    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/invasion-1920.webp',
        content: html`<div class="play">
            <ol class="steps">
                <li>
                    <h2>${t.buy.title}</h2>
                    <p>${t.buy.text}</p>
                    <div class="actions">
                        ${button(t.buy.steam, LINKS.steamStore, true)}
                        ${button(t.buy.gog, LINKS.gogStore, true)}
                    </div>
                </li>
                <li ${v.user ? raw('class="is-done"') : ''}>
                    <h2>${t.account.title}</h2>
                    ${
                        v.user
                            ? html`<p>${t.account.done(v.user.name)}</p>`
                            : html`<p>${t.account.text}</p>
                                  <div class="actions">
                                      ${button(t.account.action, `${v.config.userServiceUrl}/register`)}
                                  </div>`
                    }
                </li>
                <li>
                    <h2>${t.link.title}</h2>
                    <p>${t.link.text}</p>
                    <div class="actions">
                        ${button(t.link.steam, '/account/link', true)}
                        ${button(t.link.gog, '/account/linkGog', true)}
                    </div>
                </li>
                <li>
                    <h2>${d.title}</h2>
                    <p>${d.text}</p>
                    <div class="actions">
                        ${download('windows', d.windows, false)}
                        ${download('linux', d.linux, true)}
                        ${!release?.windows && button(d.fallback, RELEASES_PAGE)}
                    </div>
                    <p><a href="${LINKS.linuxGuide}">${d.linuxGuide}</a></p>
                    <details class="disclosure">
                        <summary>${d.smartscreenTitle}</summary>
                        <p>${d.smartscreenText}</p>
                        <img
                            src="${v.asset('/img/smartscreen.webp')}"
                            alt="${d.smartscreenAlt}"
                            loading="lazy"
                        />
                    </details>
                </li>
                <li>
                    <h2>${t.start.title}</h2>
                    <p>${t.start.text}</p>
                    <div class="actions">
                        ${button(t.start.steam, LINKS.findSteamFolder, true)}
                        ${button(t.start.gog, LINKS.findGogFolder, true)}
                    </div>
                </li>
            </ol>
            <aside>
                <h2>${t.nextTitle}</h2>
                <ul class="link-list">
                    ${linkCard(t.nextVideo, t.nextVideoText, LINKS.beginnerVideo)}
                    ${linkCard(t.nextRules, t.nextRulesText, '/rules')}
                    ${linkCard(t.nextHelp, t.nextHelpText, v.config.discordUrl)}
                </ul>
            </aside>
        </div>`,
    })
}

interface Feature {
    image: string
    title: string
    text: string
    links?: { label: string; to: string }[]
}

const features = (v: View, sections: Feature[]) =>
    html`<div class="features">
        ${sections.map(
            (section) =>
                html`<section class="feature">
                    <div>
                        <h2>${section.title}</h2>
                        <p>${section.text}</p>
                        ${
                            section.links &&
                            html`<p class="link-row">
                                ${section.links.map(
                                    ({ label, to }) =>
                                        html`<a
                                            href="${to === 'discord' ? v.config.discordUrl : to}"
                                            >${label}</a
                                        > `
                                )}
                            </p>`
                        }
                    </div>
                    <img
                        src="${v.asset(`/img/${section.image}`)}"
                        alt=""
                        loading="lazy"
                    />
                </section>`
        )}
    </div>`

const callout = (title: string, text: Part, actions?: Part | Part[]) =>
    html`<section class="callout">
        <h2>${title}</h2>
        <p>${text}</p>
        ${actions && html`<div class="actions">${actions}</div>`}
    </section>`

export const campaignPage = (v: View) => {
    const t = v.t.campaign
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-campaign.webp',
        content: [
            features(v, t.sections),
            callout(
                t.buildTitle,
                t.buildText,
                button(t.buildLink, LINKS.campaignDiscord)
            ),
        ],
    })
}

export const aiPage = (v: View) => {
    const t = v.t.ai
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-ai.webp',
        content: [
            html`<ul class="profiles">
                ${t.list.map(
                    (ai) =>
                        html`<li class="profile">
                            <img
                                src="${v.asset(`/img/${ai.image}`)}"
                                alt=""
                                width="96"
                                height="96"
                                loading="lazy"
                            />
                            <div>
                                <h2>${ai.name}</h2>
                                <p class="hint">${t.by(ai.author)}</p>
                                <p>${ai.text}</p>
                                <a href="${ai.link}">${t.devlog}</a>
                            </div>
                        </li>`
                )}
            </ul>`,
            callout(t.cheatTitle, t.cheatText),
        ],
    })
}

export const changesPage = (v: View) => {
    const t = v.t.changes
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/campaign-missions.webp',
        content: [
            html`<div class="changes">
                ${t.sections.map(
                    (section) =>
                        html`<section>
                            <h2>${section.title}</h2>
                            <ul>
                                ${section.items.map((item) => html`<li>${item}</li>`)}
                            </ul>
                        </section>`
                )}
            </div>`,
            callout(t.moreTitle, t.moreText, [
                button(t.wiki, LINKS.changesWiki),
                button(t.patchNotes, LINKS.patchNotes, true),
            ]),
        ],
    })
}

export const tutorialsPage = (v: View) => {
    const t = v.t.tutorials
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-tutorial.webp',
        content: [
            html`<div class="guides">
                    ${t.sections.map(
                        (section) =>
                            html`<section>
                                <h2>${section.title}</h2>
                                <ul class="guide-list">
                                    ${section.guides.map(
                                        (guide) =>
                                            html`<li>
                                                <a href="${guide.link}"
                                                    >${guide.title}</a
                                                >
                                                <span class="hint"
                                                    >${guide.by}</span
                                                >
                                                <p>${guide.text}</p>
                                            </li>`
                                    )}
                                </ul>
                            </section>`
                    )}
                </div>
                <p class="guide-more">
                    <a class="more-link" href="${LINKS.guideLibrary}"
                        >${t.library}</a
                    >
                    <a class="more-link" href="${LINKS.guides}">${t.wiki}</a>
                </p>`,
            callout(t.trainerTitle, t.trainerText, [
                button(t.trainerReplay, LINKS.replayReview),
                button(t.trainerDiscord, LINKS.trainingDiscord, true),
            ]),
        ],
    })
}

export const creatorsPage = (v: View, creators?: ActiveCreator[]) => {
    const t = v.t.creators
    const profile = (creator: ActiveCreator) => {
        const { id, language, channel, twitch, video } = creator
        return html`<li class="profile">
            <img
                src="${v.asset(`/img/creators/${id}.webp`)}"
                alt=""
                width="72"
                height="72"
                loading="lazy"
            />
            <div>
                <h3>${t.people[id].name}</h3>
                <p class="hint">
                    ${t.languages[language]}
                    <a href="https://www.youtube.com/channel/${channel}"
                        >${t.youtube}</a
                    >
                    ${twitch && html`<a href="https://www.twitch.tv/${twitch}">${t.twitch}</a>`}
                </p>
                <p>${t.people[id].text}</p>
                ${
                    video &&
                    html`<p class="latest-video">
                        <span class="hint"
                            >${t.latest}, ${formatDate(v, video.date)}</span
                        >
                        <a href="${video.url}">${video.title}</a>
                    </p>`
                }
            </div>
        </li>`
    }
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-contentcreator.webp',
        content: !creators
            ? notice('info', t.unavailable)
            : CREATOR_GROUPS.map(
                  (group) =>
                      html`<section class="creator-group">
                          <h2>${t.groups[group].title}</h2>
                          <p>${t.groups[group].text}</p>
                          <ul class="profiles">
                              ${creators.filter((creator) => creator.group === group).map(profile)}
                          </ul>
                      </section>`
              ),
    })
}

export const teamsPage = (v: View) => {
    const t = v.t.teams
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-fafteams.webp',
        content: [
            html`<ul class="teams">
                    ${TEAMS.map(
                        ({ id, lead, logo }) =>
                            html`<li>
                                <img
                                    src="${v.asset(`/images/fafteams/${logo}.png`)}"
                                    alt=""
                                    width="128"
                                    height="64"
                                    loading="lazy"
                                />
                                <h2>${t.list[id].name}</h2>
                                <p class="hint">${t.lead(lead)}</p>
                                <p>${t.list[id].text}</p>
                            </li>`
                    )}
                </ul>
                <p>
                    <a class="more-link" href="${LINKS.teams}">${t.more}</a>
                </p>`,
            callout(
                t.associationTitle,
                html`${t.associationText}<br />${t.board(
                        new Intl.DateTimeFormat(v.locale, {
                            year: 'numeric',
                            month: 'long',
                            timeZone: 'UTC',
                        }).format(
                            Date.UTC(BOARD.since.year, BOARD.since.month - 1)
                        ),
                        BOARD.president,
                        new Intl.ListFormat(v.locale).format(BOARD.members)
                    )}`,
                [
                    button(t.associationMore, LINKS.association),
                    button(t.associationJoin, LINKS.associationJoin, true),
                    button(
                        t.associationStatutes,
                        LINKS.associationStatutes,
                        true
                    ),
                ]
            ),
        ],
    })
}

export const contributePage = (v: View) => {
    const t = v.t.contribute
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-contribution.webp',
        content: [
            features(v, t.sections),
            callout(
                t.donateTitle,
                t.donateText,
                button(t.donateLink, '/donation')
            ),
        ],
    })
}

export const donatePage = (v: View) => {
    const t = v.t.donate
    return standardPage(v, {
        title: t.title,
        intro: t.intro,
        image: '/img/banner-donation.webp',
        content: html`<div class="donate">
                <section>
                    <h2>${t.patreonTitle}</h2>
                    <p>${t.patreonText}</p>
                    ${button(t.patreon, LINKS.patreon)}
                </section>
                <section>
                    <h2>${t.paypalTitle}</h2>
                    <p>${t.paypalText}</p>
                    ${button(t.paypal, LINKS.paypal, true)}
                </section>
            </div>
            <section class="shares">
                <h2>${t.shareTitle}</h2>
                <ul>
                    ${t.shares.map(
                        ({ label, percent }) =>
                            html`<li style="flex-grow: ${percent}">
                                <strong>${percent}%</strong> ${label}
                            </li>`
                    )}
                </ul>
            </section>`,
    })
}

export const documentPage = (
    v: View,
    title: string,
    document: { html: string; headings: { id: string; text: string }[] }
) =>
    standardPage(v, {
        title,
        content: html`<div class="document">
            ${
                document.headings.length > 2 &&
                html`<nav
                    class="contents"
                    aria-label="${v.t.documents.contents}"
                >
                    <h2>${v.t.documents.contents}</h2>
                    <ul>
                        ${document.headings.map(({ id, text }) => html`<li><a href="#${id}">${text}</a></li>`)}
                    </ul>
                </nav>`
            }
            <article class="prose">${raw(document.html)}</article>
        </div>`,
    })

/** Errors and dead ends: one sentence and a way out. */
export const messagePage = (
    v: View,
    title: string,
    text: string,
    action: Part
) =>
    standardPage(v, {
        title,
        intro: text,
        image: '/img/banner-404.webp',
        actions: action,
        content: null,
    })
