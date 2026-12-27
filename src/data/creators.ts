import { Cached } from '../lib/cached.ts'
import { plainText } from './wordpress-markup.ts'

/**
 * The people on the content creators page. Nobody has to remove those who
 * stop: who has not published anything for half a year is not shown, and
 * comes back with the next video. Only guides stay. The texts are in the i18n catalog.
 */
export const CREATORS = [
    // Players near the top of the leaderboards
    creator('jagged', 'players', 'en', 'UCVukA3ixN8_ZNxnqxq3YD1g'),
    creator('yudi', 'players', 'en', 'UCBeZNavsugEuaEjd0lkIpDg', {
        twitch: 'yudi_dddddd',
    }),
    creator('farmsletje', 'players', 'en', 'UCVwPlOM-IZu5i3O4LmuH3Uw', {
        twitch: 'stellartactician',
    }),
    creator('bullydozer', 'players', 'en', 'UCUncw15A7POxUytZ8PSSjzA'),
    creator('zlo', 'players', 'ru', 'UCGTqO_hNF54Y30GimkfO44w'),
    creator('robogear', 'players', 'ru', 'UC6tdk6AOO32dY62wI022eCg'),
    creator('seraphimNoob', 'players', 'en', 'UCTrqDgl5KwTRjDE2imF210A', {
        guides: true,
    }),
    creator('harzer99', 'players', 'en', 'UCSbW7bW6xkxHT5IjtkOW62Q'),

    creator('gyle', 'casters', 'en', 'UCzY7MBSgNLZOMxMIFwtf2bw'),
    creator('derp', 'casters', 'en', 'UClJvzmGdjwgzh75TXnTwl6w'),
    creator('strategicLaunch', 'casters', 'en', 'UCUpR1E8bZwXtBstFTjHfouw', {
        otherGames: true,
    }),
    creator('commissar', 'casters', 'en', 'UCaa__JYHQNRN5rgX7PvEEIQ'),
    creator('endranii', 'casters', 'en', 'UCdLZ0TooThIyWsYOYmwE3lw'),
    creator('willow', 'casters', 'en', 'UC8lU7OuwPGDQibMhnvSvf1w'),
    creator('duelist', 'casters', 'en', 'UCDDNS1XW0-o1FRPvaR9-pKA'),
    creator('tacticalTakeover', 'casters', 'en', 'UCczxXMnVSfT3kRMC_ow-Msg'),
    creator('yuri', 'casters', 'ru', 'UCKucg78eVWN8ud_6dF-9D5w'),
    creator('putin', 'casters', 'ru', 'UC6XZnyeMNWLk7PmfexteI-A'),
    creator('lenkin', 'casters', 'ru', 'UCHWXYe53iUoYzcS7VVU2G2Q'),
]

export const CREATOR_GROUPS = ['players', 'casters'] as const
export type CreatorGroup = (typeof CREATOR_GROUPS)[number]

interface Creator<Id extends string = string> {
    id: Id
    group: CreatorGroup
    language: 'en' | 'ru'
    /** The id of the YouTube channel. */
    channel: string
    twitch?: string
    /** Only videos that mention the game count. */
    otherGames?: boolean
    /** Guides stay useful, so these are listed however old they are. */
    guides?: boolean
}
type Extras = Pick<Creator, 'twitch' | 'otherGames' | 'guides'>

function creator<Id extends string>(
    id: Id,
    group: CreatorGroup,
    language: Creator['language'],
    channel: string,
    extras: Extras = {}
): Creator<Id> {
    return { id, group, language, channel, ...extras }
}

export interface Video {
    title: string
    url: string
    date: string
}

const ACTIVE_MS = 183 * 24 * 60 * 60_000
const ABOUT_THE_GAME = /supreme ?commander|forged alliance|\bfaf\b/i

/** Reads the feed that YouTube offers for each channel, newest video first. */
export function latestVideo(
    feed: string,
    otherGames = false
): Video | undefined {
    return feed
        .split('<entry>')
        .slice(1)
        .map((entry) => ({
            title: plainText(entry.match(/<title>(.*?)<\/title>/s)?.[1] ?? ''),
            url: `https://www.youtube.com/watch?v=${entry.match(/<yt:videoId>([\w-]+)</)?.[1]}`,
            date: entry.match(/<published>(.*?)</)?.[1] ?? '',
        }))
        .find((video) => !otherGames || ABOUT_THE_GAME.test(video.title))
}

export type ActiveCreator = (typeof CREATORS)[number] & {
    video: Video | undefined
}

/** Everyone who is still active, those with the newest video first. */
export function creators(youtubeUrl: string, now = Date.now) {
    // Keeps the last answer for a channel whose feed fails for a while.
    const videos = new Map<string, Video | undefined>()

    const load = async ({ id, channel, otherGames }: Creator) => {
        const response = await fetch(
            `${youtubeUrl}/feeds/videos.xml?channel_id=${channel}`,
            { signal: AbortSignal.timeout(10_000) }
        )
        if (!response.ok) throw new Error(`YouTube answered ${response.status}`)
        videos.set(id, latestVideo(await response.text(), otherGames))
    }

    return new Cached<ActiveCreator[]>(
        'creators',
        async () => {
            const results = await Promise.allSettled(CREATORS.map(load))
            const failed = results.filter((r) => r.status === 'rejected')
            if (failed.length)
                console.warn(
                    `${failed.length} YouTube feeds failed:`,
                    failed[0]?.reason
                )
            return CREATORS.map((entry) => ({
                ...entry,
                video: videos.get(entry.id),
            }))
                .filter(
                    ({ id, video, guides }) =>
                        // Without an answer from YouTube, nobody is hidden.
                        guides ||
                        !videos.has(id) ||
                        (video && now() - Date.parse(video.date) < ACTIVE_MS)
                )
                .sort((a, b) =>
                    (b.video?.date ?? '').localeCompare(a.video?.date ?? '')
                )
        },
        { ttlMs: 60 * 60_000 }
    )
}
