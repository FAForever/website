import { Cached } from '../lib/cached.ts'
import { rsql, type FafApi } from '../lib/faf-api.ts'

/**
 * Leaderboard names as used in URLs, with their technical names in the FAF API.
 * The API also still has `tmm_4v4_share_until_death`, a queue that was closed.
 */
const TECHNICAL_NAMES = {
    '1v1': 'ladder_1v1',
    '2v2': 'tmm_2v2',
    '3v3': 'tmm_3v3',
    '4v4': 'tmm_4v4_full_share',
    global: 'global',
} as const

export type LeaderboardName = keyof typeof TECHNICAL_NAMES
export const LEADERBOARDS = Object.keys(TECHNICAL_NAMES) as LeaderboardName[]
export const isLeaderboard = (name: string): name is LeaderboardName =>
    Object.hasOwn(TECHNICAL_NAMES, name)

/**
 * Also the public shape of /leaderboards/<name>.json. `wonGames` is only passed
 * on: the API counts it over other games than `totalgames`, so the two do not
 * make a win rate.
 */
export interface Entry {
    playerId: string
    rating: number
    totalgames: number
    wonGames: number
    date: string
    label: string
}

/** The time spans players can be filtered by, in days. */
const DAYS = { 1: 30, 3: 91, 6: 182, 12: 365 } as const
export type Months = keyof typeof DAYS

/** One month is 30 days, as in the FAF client, so that both show the same ranks. */
export const activeSince = (months: Months, now = Date.now()) =>
    new Date(now - DAYS[months] * 86_400_000).toISOString()

export const activeWithin = (entries: Entry[], months: Months) => {
    const since = activeSince(months)
    return entries.filter((entry) => entry.date >= since)
}

/** How often leaderboards and running league seasons are updated. */
export const RANKING_TTL_MS = 5 * 60_000
const FULL_LOAD_MS = 60 * 60_000
/** Reads a little further back, for ratings that were saved with a delay. */
const OVERLAP_MS = 10 * 60_000

async function fetchRatings(
    api: FafApi,
    technicalName: string,
    since: string
): Promise<Entry[]> {
    const { data, included } = await api.getAll('/data/leaderboardRating', {
        include: 'player',
        // The id keeps players with the same rating in order between two pages.
        sort: '-rating,id',
        filter: `leaderboard.technicalName==${rsql(technicalName)};updateTime=ge="${since}"`,
    })
    const names = new Map(
        included
            .filter((item) => item.type === 'player')
            .map((item) => [item.id, String(item.attributes.login)])
    )
    return data.map((item) => {
        const player = item.relationships?.player?.data
        const playerId = player && !Array.isArray(player) ? player.id : item.id
        return {
            playerId,
            rating: item.attributes.rating,
            totalgames: item.attributes.totalGames,
            wonGames: item.attributes.wonGames,
            date: item.attributes.updateTime,
            label: names.get(playerId) ?? 'unknown user',
        }
    })
}

/** Puts changed ratings in place of the old ones. */
export function mergeRatings(entries: Entry[], changed: Entry[]): Entry[] {
    const players = new Map(entries.map((entry) => [entry.playerId, entry]))
    for (const entry of changed) players.set(entry.playerId, entry)
    return [...players.values()].sort((a, b) => b.rating - a.rating)
}

/**
 * A leaderboard has thousands of players, of whom few play within minutes. So
 * only changed ratings are read, and everything once an hour, which also picks
 * up new names and drops players who have been away for too long.
 */
function leaderboardLoader(api: FafApi, technicalName: string) {
    let entries: Entry[] = []
    let fullLoadAt = -Infinity

    return async (): Promise<Entry[]> => {
        const now = Date.now()
        if (now - fullLoadAt >= FULL_LOAD_MS) {
            entries = await fetchRatings(api, technicalName, activeSince(12))
            fullLoadAt = now
            return entries
        }
        const newest = entries.reduce(
            (latest, entry) => Math.max(latest, Date.parse(entry.date)),
            fullLoadAt - FULL_LOAD_MS
        )
        const since = new Date(newest - OVERLAP_MS).toISOString()
        entries = mergeRatings(
            entries,
            await fetchRatings(api, technicalName, since)
        )
        return entries
    }
}

export class Leaderboards {
    readonly #boards: Map<LeaderboardName, Cached<Entry[]>>

    constructor(api: FafApi) {
        this.#boards = new Map(
            LEADERBOARDS.map((name) => [
                name,
                new Cached(
                    `leaderboard ${name}`,
                    leaderboardLoader(api, TECHNICAL_NAMES[name]),
                    { ttlMs: RANKING_TTL_MS }
                ),
            ])
        )
    }

    get(name: LeaderboardName) {
        return this.#boards.get(name)!.get()
    }

    peek(name: LeaderboardName) {
        return this.#boards.get(name)!.peek()
    }

    /** The players who are ranked by default, if already known. */
    active(name: LeaderboardName): Entry[] | undefined {
        const entries = this.peek(name)
        return entries && activeWithin(entries, 1)
    }

    /** Names starting with the given text, best rated first. */
    async suggestPlayers(prefix: string, limit = 10): Promise<string[]> {
        const needle = prefix.toLowerCase()
        const names: string[] = []
        for (const { label } of await this.get('global')) {
            if (!label.toLowerCase().startsWith(needle)) continue
            names.push(label)
            if (names.length === limit) break
        }
        return names
    }
}
