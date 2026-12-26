import { Cached } from '../lib/cached.ts'
import type { FafApi, Resource } from '../lib/faf-api.ts'
import { RANKING_TTL_MS, type LeaderboardName } from './leaderboards.ts'

export type LeagueName = Exclude<LeaderboardName, 'global'>

/** League names as used in URLs, with their technical names in the FAF API. */
const TECHNICAL_NAMES: Record<LeagueName, string> = {
    '1v1': '1v1_league',
    '2v2': '2v2_league',
    '3v3': '3v3_league',
    '4v4': '4v4_full_share_league',
}

export const LEAGUES = Object.keys(TECHNICAL_NAMES) as LeagueName[]
export const isLeague = (name: string): name is LeagueName =>
    Object.hasOwn(TECHNICAL_NAMES, name)

export interface Season {
    id: string
    number: number
    start: string
    end: string
}

export interface Tier {
    /** Orders the tiers of a season, the lowest first. */
    order: number
    /** Such as `gold`. */
    division: string
    /** A Roman numeral. */
    subdivision: string
    image: string | null
}

export interface Placement {
    rank: number
    player: string
    score: number
    games: number
    tier: Tier
}

const HOUR_MS = 60 * 60_000
const PLAYERS_PER_REQUEST = 100
const PARALLEL_REQUESTS = 6

const reference = (resource: Resource | undefined, name: string) => {
    const data = resource?.relationships?.[name]?.data
    return data && !Array.isArray(data) ? data.id : undefined
}

/** Names can arrive as a translation key, such as `leagues.divisionName.gold`. */
const lastSegment = (key: unknown) =>
    String(key ?? '')
        .split('.')
        .at(-1)!

function parseTiers(included: Resource[]): Map<string, Tier> {
    const divisions = new Map(
        included
            .filter((item) => item.type === 'leagueSeasonDivision')
            .map((item) => [item.id, item])
    )
    const tiers = new Map<string, Tier>()
    for (const item of included) {
        if (item.type !== 'leagueSeasonDivisionSubdivision') continue
        const division = divisions.get(
            reference(item, 'leagueSeasonDivision') ?? ''
        )
        if (!division) continue
        const { attributes } = item
        tiers.set(item.id, {
            order:
                division.attributes.divisionIndex * 1000 +
                attributes.subdivisionIndex,
            division: lastSegment(division.attributes.nameKey).toLowerCase(),
            subdivision: lastSegment(attributes.nameKey).toUpperCase(),
            image: attributes.mediumImageUrl ?? attributes.imageUrl ?? null,
        })
    }
    return tiers
}

/** Seasons, divisions and placements, read the way the FAF client does. */
export class Leagues {
    readonly #api: FafApi
    readonly #seasons: Cached<Map<LeagueName, Season[]>>
    #names = new Map<string, string>()
    #namesSince = -Infinity
    readonly #placements = new Map<string, Cached<Placement[]>>()

    constructor(api: FafApi) {
        this.#api = api
        this.#seasons = new Cached(
            'league seasons',
            () => this.#fetchSeasons(),
            { ttlMs: HOUR_MS }
        )
    }

    /** The seasons that have started, the latest first. */
    async seasons(league: LeagueName): Promise<Season[]> {
        return (await this.#seasons.get()).get(league) ?? []
    }

    /** Every placed player, the best first. */
    placements(season: Season): Promise<Placement[]> {
        return this.#cachedPlacements(season).get()
    }

    /** Starts to update the running seasons if they are due. */
    refresh() {
        const seasons = this.#seasons.peek()
        for (const league of LEAGUES) {
            const current = seasons?.get(league)?.[0]
            if (current) this.#cachedPlacements(current).peek()
        }
    }

    #cachedPlacements(season: Season) {
        let cached = this.#placements.get(season.id)
        if (!cached) {
            const running = Date.parse(season.end) > Date.now()
            cached = new Cached(
                `league season ${season.id}`,
                () => this.#fetchPlacements(season.id),
                { ttlMs: running ? RANKING_TTL_MS : HOUR_MS }
            )
            this.#placements.set(season.id, cached)
        }
        return cached
    }

    async #fetchSeasons() {
        const { data, included } = await this.#api.getAll(
            '/data/leagueSeason',
            {
                include: 'league',
                sort: '-startDate',
                filter: `startDate=le="${new Date().toISOString()}"`,
            }
        )
        const leagues = new Map(
            included
                .filter((item) => item.type === 'league')
                .map((item) => [item.id, item.attributes.technicalName])
        )
        return new Map(
            LEAGUES.map((name) => [
                name,
                data
                    .filter(
                        (item) =>
                            leagues.get(reference(item, 'league') ?? '') ===
                            TECHNICAL_NAMES[name]
                    )
                    .map((item): Season => ({
                        id: item.id,
                        number: item.attributes.seasonNumber,
                        start: item.attributes.startDate,
                        end: item.attributes.endDate,
                    })),
            ])
        )
    }

    async #fetchPlacements(seasonId: string): Promise<Placement[]> {
        const { data, included } = await this.#api.getAll(
            '/data/leagueSeasonScore',
            {
                include: 'leagueSeasonDivisionSubdivision.leagueSeasonDivision',
                filter: `leagueSeason.id==${seasonId};score=ge=0`,
                sort: 'id',
            }
        )
        const tiers = parseTiers(included)
        const names = await this.#playerNames(
            data.map((item) => String(item.attributes.loginId))
        )
        return data
            .flatMap((item) => {
                const tier = tiers.get(
                    reference(item, 'leagueSeasonDivisionSubdivision') ?? ''
                )
                if (!tier) return []
                const { loginId, score, gameCount } = item.attributes
                return {
                    rank: 0,
                    player: names.get(String(loginId)) ?? 'unknown user',
                    score,
                    games: gameCount,
                    tier,
                }
            })
            .sort((a, b) => b.tier.order - a.tier.order || b.score - a.score)
            .map((placement, index) => ({ ...placement, rank: index + 1 }))
    }

    /**
     * Scores only carry the number of the player's account. Names are kept for
     * an hour, so an update asks only for players it has not seen.
     */
    async #playerNames(ids: string[]) {
        if (Date.now() - this.#namesSince >= HOUR_MS) {
            this.#names = new Map()
            this.#namesSince = Date.now()
        }
        const names = this.#names
        const missing = ids.filter((id) => !names.has(id))
        const chunks: string[][] = []
        for (let i = 0; i < missing.length; i += PLAYERS_PER_REQUEST)
            chunks.push(missing.slice(i, i + PLAYERS_PER_REQUEST))

        for (let i = 0; i < chunks.length; i += PARALLEL_REQUESTS) {
            const documents = await Promise.all(
                chunks.slice(i, i + PARALLEL_REQUESTS).map((chunk) =>
                    this.#api.getAll('/data/player', {
                        filter: `id=in=(${chunk.join(',')})`,
                        'fields[player]': 'login',
                    })
                )
            )
            for (const { data } of documents)
                for (const player of data)
                    names.set(player.id, String(player.attributes.login))
        }
        return names
    }
}
