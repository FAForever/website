import { Cached } from '../lib/cached.ts'

const CATEGORY = {
    news: 587,
    newshub: 283,
    newshubArchive: 284,
    tournaments: 638,
    creators: 639,
    teams: 636,
}

interface Post {
    title: { rendered: string }
    content: { rendered: string }
    date: string
    categories: number[]
    newshub_externalLinkUrl?: string
    newshub_sortIndex?: string
    _embedded?: {
        author?: { name: string }[]
        'wp:featuredmedia'?: {
            source_url?: string
            media_details?: {
                sizes?: Record<string, { source_url: string } | undefined>
            }
        }[]
    }
}

export interface NewsArticle {
    slug: string
    /** The address format used before 2023, kept for old links. */
    bcSlug: string
    date: string
    title: string
    content: string
    author: string
    media: string | null
    /** The same picture, 768 pixels wide. */
    preview: string | null
}

export interface NewshubItem {
    category: number[]
    sortIndex: string
    link: string
    date: string
    title: string
    content: string
    author: string
    media: string | null
    /** The same picture, 768 pixels wide. */
    preview: string | null
}

export interface ContentBlock {
    content: string
    category?: number[]
}

/** Must stay stable: published article links are derived from titles. */
export const slugify = (title: string) =>
    title
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .toLowerCase()
        .replace(/[^a-z\d]+/g, '-')
        .replace(/^-|-$/g, '')

const author = (post: Post) => post._embedded?.author?.[0]?.name ?? 'FAF'
const media = (post: Post) =>
    post._embedded?.['wp:featuredmedia']?.[0]?.source_url ?? null
const preview = (post: Post) =>
    post._embedded?.['wp:featuredmedia']?.[0]?.media_details?.sizes
        ?.medium_large?.source_url ?? media(post)

/**
 * Editorial content. WordPress is run by FAF and only written to by its own
 * team, so its HTML is trusted markup; the content security policy still keeps
 * scripts in it from running.
 */
export class Wordpress {
    readonly #baseUrl: string

    constructor(baseUrl: string) {
        this.#baseUrl = baseUrl
    }

    readonly news = this.#cached('news', async () =>
        (
            await this.#posts(
                CATEGORY.news,
                100,
                '_links.author,_links.wp:featuredmedia,_embedded,title,content.rendered,date,categories'
            )
        ).map((post): NewsArticle => ({
            slug: slugify(post.title.rendered),
            bcSlug: post.title.rendered.replace(/ /g, '-'),
            date: post.date,
            title: post.title.rendered,
            content: post.content.rendered,
            author: author(post),
            media: media(post),
            preview: preview(post),
        }))
    )

    readonly newshub = this.#cached('newshub', async () =>
        (
            await this.#posts(
                CATEGORY.newshub,
                10,
                '_links.author,_links.wp:featuredmedia,_embedded,title,newshub_externalLinkUrl,newshub_sortIndex,content.rendered,date,categories'
            )
        )
            .filter(
                (post) => !post.categories.includes(CATEGORY.newshubArchive)
            )
            .map((post): NewshubItem => ({
                category: post.categories,
                sortIndex: post.newshub_sortIndex ?? '0',
                link: post.newshub_externalLinkUrl ?? '',
                date: post.date,
                title: post.title.rendered,
                content: post.content.rendered,
                author: author(post),
                media: media(post),
                preview: preview(post),
            }))
            .sort((a, b) => Number(b.sortIndex) - Number(a.sortIndex))
    )

    readonly tournaments = this.#cached('tournaments', async () =>
        (
            await this.#posts(
                CATEGORY.tournaments,
                10,
                'content.rendered,categories'
            )
        )
            .filter(
                (post) => !post.categories.includes(CATEGORY.newshubArchive)
            )
            .map((post): ContentBlock => ({
                content: post.content.rendered,
                category: post.categories,
            }))
    )

    readonly creators = this.#blocks('creators', CATEGORY.creators)
    readonly teams = this.#blocks('teams', CATEGORY.teams)

    #blocks(name: string, category: number) {
        return this.#cached(name, async () =>
            (
                await this.#posts(category, 100, 'content.rendered,categories')
            ).map((post): ContentBlock => ({ content: post.content.rendered }))
        )
    }

    #cached<T>(name: string, load: () => Promise<T>) {
        return new Cached(`wordpress ${name}`, load, { ttlMs: 15 * 60_000 })
    }

    async #posts(category: number, limit: number, fields: string) {
        const url = `${this.#baseUrl}/wp-json/wp/v2/posts/?per_page=${limit}&_embed&_fields=${fields}&categories=${category}`
        const response = await fetch(url, {
            signal: AbortSignal.timeout(20_000),
        })
        if (!response.ok)
            throw new Error(`WordPress answered ${response.status}`)
        return (await response.json()) as Post[]
    }
}
