/** Thrown when an upstream service has not delivered any data yet. */
export class Unavailable extends Error {}

interface Options {
    ttlMs: number
    /** Pause after a failed refresh, so a struggling upstream is left alone. */
    retryMs?: number
    now?: () => number
}

/**
 * One cached upstream value.
 *
 * Once loaded, reads never wait: an expired value is returned as is while a
 * single refresh runs in the background, and it stays available if that
 * refresh fails. Only the very first read waits for the upstream.
 */
export class Cached<T> {
    readonly #name: string
    readonly #load: () => Promise<T>
    readonly #ttlMs: number
    readonly #retryMs: number
    readonly #now: () => number
    #value: { data: T; loadedAt: number } | undefined
    #failedAt = -Infinity
    #pending: Promise<T> | undefined

    constructor(name: string, load: () => Promise<T>, options: Options) {
        this.#name = name
        this.#load = load
        this.#ttlMs = options.ttlMs
        this.#retryMs = options.retryMs ?? 30_000
        this.#now = options.now ?? Date.now
    }

    /** The current value, or undefined if nothing has been loaded yet. */
    peek(): T | undefined {
        this.#refreshIfStale()
        return this.#value?.data
    }

    async get(maxWaitMs = 8_000): Promise<T> {
        this.#refreshIfStale()
        if (this.#value) return this.#value.data
        if (!this.#pending) throw new Unavailable(this.#name)

        let timer: NodeJS.Timeout | undefined
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(
                () => reject(new Unavailable(this.#name)),
                maxWaitMs
            )
        })
        try {
            return await Promise.race([this.#pending, timeout])
        } catch (cause) {
            throw new Unavailable(this.#name, { cause })
        } finally {
            clearTimeout(timer)
        }
    }

    /** Loads a new value now. Concurrent calls share one request. */
    refresh(): Promise<T> {
        this.#pending ??= this.#load()
            .then((data) => {
                this.#value = { data, loadedAt: this.#now() }
                this.#failedAt = -Infinity
                return data
            })
            .catch((error: unknown) => {
                this.#failedAt = this.#now()
                console.error(`[cache] ${this.#name} failed to load`, error)
                throw error
            })
            .finally(() => {
                this.#pending = undefined
            })
        return this.#pending
    }

    #refreshIfStale() {
        const now = this.#now()
        const fresh = this.#value && now - this.#value.loadedAt < this.#ttlMs
        if (fresh || this.#pending || now - this.#failedAt < this.#retryMs)
            return
        // The failure is logged in refresh() and reported to waiting readers.
        this.refresh().catch(() => {})
    }
}
