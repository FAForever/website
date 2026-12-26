import { Cached } from '../lib/cached.ts'

const REPOSITORY = 'FAForever/downlords-faf-client'
export const RELEASES_PAGE = `https://github.com/${REPOSITORY}/releases/latest`

export interface ClientRelease {
    version: string
    windows: Download | undefined
    linux: Download | undefined
}
interface Download {
    url: string
    megabytes: number
}

interface GithubRelease {
    tag_name: string
    assets: { name: string; size: number; browser_download_url: string }[]
}

/** The latest FAF client, so the download button can link straight to it. */
export const clientRelease = (githubApiUrl: string) =>
    new Cached<ClientRelease>(
        'client release',
        async () => {
            const response = await fetch(
                `${githubApiUrl}/repos/${REPOSITORY}/releases/latest`,
                {
                    headers: { 'user-agent': 'faf-website' },
                    signal: AbortSignal.timeout(10_000),
                }
            )
            if (!response.ok)
                throw new Error(`GitHub answered ${response.status}`)
            const release = (await response.json()) as GithubRelease

            const download = (pattern: RegExp): Download | undefined => {
                const asset = release.assets.find((a) => pattern.test(a.name))
                return (
                    asset && {
                        url: asset.browser_download_url,
                        megabytes: Math.round(asset.size / 1_000_000),
                    }
                )
            }
            return {
                version: release.tag_name.replace(/^v/, ''),
                windows: download(/\.exe$/),
                linux: download(/unix.*\.tar\.gz$/),
            }
        },
        { ttlMs: 15 * 60_000 }
    )
