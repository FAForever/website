import type { Config } from './config.ts'
import { clientRelease } from './data/client-release.ts'
import { Clans } from './data/clans.ts'
import { creators } from './data/creators.ts'
import { LEADERBOARDS, Leaderboards } from './data/leaderboards.ts'
import { Leagues } from './data/leagues.ts'
import { Wordpress } from './data/wordpress.ts'
import { createServiceApi, createTokenRenewer } from './lib/faf-api.ts'
import { Sealer } from './lib/sealer.ts'

export type Services = ReturnType<typeof createServices>

export function createServices(config: Config) {
    const api = createServiceApi(config)
    return {
        config,
        api,
        clans: new Clans(api),
        leaderboards: new Leaderboards(api),
        leagues: new Leagues(api),
        wordpress: new Wordpress(config.wordpressUrl),
        release: clientRelease(config.githubApiUrl),
        creators: creators(config.youtubeUrl),
        sealer: new Sealer(config.sessionSecret),
        renewTokens: createTokenRenewer(config),
    }
}

/** Starts loading everything the public pages show. */
export function warmUp({ clans, wordpress, release, creators }: Services) {
    clans.peek()
    release.peek()
    creators.peek()
    wordpress.news.peek()
    wordpress.newshub.peek()
    wordpress.tournaments.peek()
    wordpress.creators.peek()
    wordpress.teams.peek()
}

/** Keeps the rankings up to date, even while nobody visits the website. */
export function keepRankingsFresh({ leaderboards, leagues }: Services) {
    const refresh = () => {
        for (const name of LEADERBOARDS) leaderboards.peek(name)
        leagues.refresh()
    }
    refresh()
    // The caches decide what is due; this only looks often enough.
    return setInterval(refresh, 10_000).unref()
}
