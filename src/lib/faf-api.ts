import type { Config } from '../config.ts'

export interface Tokens {
    access: string
    refresh: string
}

export interface ApiErrorDetail {
    code?: string
    title?: string
    detail?: string
}

/** The FAF API answered with an error status. */
export class ApiError extends Error {
    readonly status: number
    readonly errors: ApiErrorDetail[]

    constructor(status: number, path: string, errors: ApiErrorDetail[]) {
        super(`FAF API ${path} answered ${status}`)
        this.status = status
        this.errors = errors
    }
}

/** The visitor's login is no longer valid and could not be renewed. */
export class SessionExpired extends Error {}

export interface Resource {
    type: string
    id: string
    attributes: Record<string, any>
    relationships?: Record<
        string,
        { data: ResourceRef | ResourceRef[] | null } | undefined
    >
}
interface ResourceRef {
    type: string
    id: string
}
export interface Document<D = Resource[]> {
    data: D
    included?: Resource[]
    meta?: { page?: { totalPages?: number } }
}

type Query = Record<string, string | number>
interface RequestOptions {
    query?: Query
    /** Sent as application/x-www-form-urlencoded. */
    form?: Record<string, string>
    /** Sent as application/vnd.api+json. */
    json?: unknown
}

const TIMEOUT_MS = 20_000
const PAGE_SIZE = 100
const MAX_PAGES = 200
const PARALLEL_PAGES = 6
const JSON_API = 'application/vnd.api+json'

/** Quotes a value for an RSQL filter such as `login=="..."`. */
export const rsql = (value: string) =>
    `"${value.replace(/[\\"]/g, '\\$&').replace(/\*/g, '')}"`

interface Authorization {
    token(): Promise<string>
    /** Called once after a 401. Resolves if a retry makes sense. */
    renew(): Promise<void>
}

/** A client for the FAF API, acting as whoever `auth` provides a token for. */
export class FafApi {
    readonly #baseUrl: string
    readonly #auth: Authorization

    constructor(baseUrl: string, auth: Authorization) {
        this.#baseUrl = baseUrl
        this.#auth = auth
    }

    get<T>(path: string, query?: Query) {
        return this.request<T>('GET', path, { query })
    }

    async request<T>(
        method: string,
        path: string,
        options: RequestOptions = {}
    ): Promise<T> {
        let response = await this.#send(method, path, options)
        if (response.status === 401) {
            await response.body?.cancel()
            await this.#auth.renew()
            response = await this.#send(method, path, options)
            if (response.status === 401) throw new SessionExpired()
        }

        const text = await response.text()
        if (!response.ok)
            throw new ApiError(response.status, path, parseErrors(text))
        return (text ? JSON.parse(text) : undefined) as T
    }

    /**
     * Reads every page of a JSON:API collection. The API tells how many pages
     * there are; a page with fewer rows than asked for is not always the last.
     */
    async getAll(path: string, query: Query): Promise<Required<Document>> {
        const read = (page: number) =>
            this.get<Document>(path, {
                ...query,
                'page[number]': page,
                'page[size]': PAGE_SIZE,
                'page[totals]': 'yes',
            })

        const first = await read(1)
        const pages = first.meta?.page?.totalPages
        if (pages === undefined)
            throw new Error(`${path} did not say how many pages it has`)
        if (pages > MAX_PAGES)
            throw new Error(`${path} has more than ${MAX_PAGES} pages`)

        const documents = [first]
        for (let page = 2; page <= pages; page += PARALLEL_PAGES) {
            const count = Math.min(PARALLEL_PAGES, pages - page + 1)
            documents.push(
                ...(await Promise.all(
                    Array.from({ length: count }, (_, index) =>
                        read(page + index)
                    )
                ))
            )
        }

        // Rows can move to the next page while the pages are being read.
        const unique = (items: Resource[]) => [
            ...new Map(
                items.map((item) => [`${item.type}:${item.id}`, item])
            ).values(),
        ]
        return {
            data: unique(documents.flatMap((document) => document.data)),
            included: unique(
                documents.flatMap((document) => document.included ?? [])
            ),
            meta: first.meta!,
        }
    }

    async #send(method: string, path: string, options: RequestOptions) {
        const url = new URL(this.#baseUrl + path)
        for (const [key, value] of Object.entries(options.query ?? {}))
            url.searchParams.set(key, String(value))

        const headers: Record<string, string> = {
            authorization: `Bearer ${await this.#auth.token()}`,
            accept: 'application/json, */*',
        }
        let body: string | URLSearchParams | undefined
        if (options.form) body = new URLSearchParams(options.form)
        if (options.json !== undefined) {
            body = JSON.stringify(options.json)
            headers['content-type'] = JSON_API
            headers.accept = JSON_API
        }
        return fetch(url, {
            method,
            headers,
            body,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
    }
}

function parseErrors(body: string): ApiErrorDetail[] {
    try {
        const { errors } = JSON.parse(body) as { errors?: unknown }
        return Array.isArray(errors) ? errors : []
    } catch {
        return []
    }
}

export async function requestToken(
    oauth: Config['oauth'],
    parameters: Record<string, string>
) {
    const response = await fetch(`${oauth.url}/oauth2/token`, {
        method: 'POST',
        // Hydra is configured for client_secret_post, not HTTP basic auth.
        body: new URLSearchParams(parameters),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
        await response.body?.cancel()
        throw new Error(`Token request failed with ${response.status}`)
    }
    return (await response.json()) as {
        access_token: string
        refresh_token?: string
        expires_in: number
    }
}

/** The website itself, for public data that needs no login. */
export function createServiceApi(config: Config): FafApi {
    let token: { value: string; expires: number } | undefined
    let pending: Promise<string> | undefined

    const load = async () => {
        const result = await requestToken(config.oauth, {
            grant_type: 'client_credentials',
            client_id: config.m2m.clientId,
            client_secret: config.m2m.clientSecret,
            scope: '',
        })
        token = {
            value: result.access_token,
            expires: Date.now() + (result.expires_in - 60) * 1000,
        }
        return token.value
    }

    return new FafApi(config.apiUrl, {
        async token() {
            if (token && token.expires > Date.now()) return token.value
            pending ??= load().finally(() => {
                pending = undefined
            })
            return pending
        },
        async renew() {
            token = undefined
        },
    })
}

/**
 * Exchanges refresh tokens. Hydra invalidates a refresh token on first use, so
 * parallel requests of one visitor must share a single exchange. The result is
 * kept briefly for requests that were sent before the new cookie arrived.
 */
export function createTokenRenewer(config: Config) {
    const exchanges = new Map<string, Promise<Tokens>>()

    return (tokens: Tokens): Promise<Tokens> => {
        const known = exchanges.get(tokens.refresh)
        if (known) return known

        const exchange = requestToken(config.oauth, {
            grant_type: 'refresh_token',
            refresh_token: tokens.refresh,
            client_id: config.oauth.clientId,
            client_secret: config.oauth.clientSecret,
        }).then(
            (result) => ({
                access: result.access_token,
                refresh: result.refresh_token ?? tokens.refresh,
            }),
            (cause: unknown) => {
                throw new SessionExpired('Refresh failed', { cause })
            }
        )
        exchanges.set(tokens.refresh, exchange)
        setTimeout(() => exchanges.delete(tokens.refresh), 60_000).unref()
        return exchange
    }
}
