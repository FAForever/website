export interface Config {
    production: boolean
    port: number
    /** Public origin of this site, e.g. https://www.faforever.com */
    host: string
    baseDomain: string
    sessionSecret: string
    oauth: {
        clientId: string
        clientSecret: string
        /** Hydra's name for itself in the tokens it issues. */
        issuer: string
        /** Hydra as reached from this server. */
        url: string
        /** Hydra as reached from the visitor's browser. */
        publicUrl: string
        callbackPath: string
    }
    m2m: { clientId: string; clientSecret: string }
    apiUrl: string
    wordpressUrl: string
    userServiceUrl: string
    forumUrl: string
    discordUrl: string
    githubApiUrl: string
    youtubeUrl: string
}

const PLACEHOLDER_SECRETS = new Set(['', 'banana', '12345'])

const isLocal = (host: string) => {
    const { hostname } = new URL(host)
    return hostname === '127.0.0.1' || /(^|\.)localhost$/.test(hostname)
}

/**
 * Reads the configuration once at startup. Throws instead of falling back to
 * a guessable secret: a public deployment must never run with a placeholder.
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
    const baseDomain = env.BASE_DOMAIN || 'faforever.com'
    const host = (env.HOST || 'http://localhost:3000').replace(/\/$/, '')
    const oauthUrl = env.OAUTH_URL || `https://hydra.${baseDomain}`

    const secret = (name: string) => {
        const value = env[name] ?? ''
        if (value === '' || (PLACEHOLDER_SECRETS.has(value) && !isLocal(host)))
            throw new Error(`${name} is missing or still a placeholder`)
        return value
    }

    return {
        production: env.NODE_ENV === 'production',
        port: Number(env.PORT || 3000),
        host,
        baseDomain,
        sessionSecret: secret('SESSION_SECRET_KEY'),
        oauth: {
            clientId: secret('OAUTH_CLIENT_ID'),
            clientSecret: secret('OAUTH_CLIENT_SECRET'),
            issuer: env.OAUTH_ISSUER || `https://hydra.${baseDomain}`,
            url: oauthUrl,
            publicUrl: env.OAUTH_PUBLIC_URL || oauthUrl,
            callbackPath: `/${env.CALLBACK || 'callback'}`,
        },
        m2m: {
            clientId: secret('OAUTH_M2M_CLIENT_ID'),
            clientSecret: secret('OAUTH_M2M_CLIENT_SECRET'),
        },
        apiUrl: env.API_URL || `https://api.${baseDomain}`,
        wordpressUrl: env.WP_URL || `https://direct.${baseDomain}`,
        userServiceUrl: env.USER_SERVICE_URL || `https://user.${baseDomain}`,
        forumUrl: env.FORUM_URL || `https://forum.${baseDomain}`,
        discordUrl: env.DISCORD_URL || 'https://discord.gg/mXahVSKGVb',
        githubApiUrl: env.GITHUB_API_URL || 'https://api.github.com',
        youtubeUrl: env.YOUTUBE_URL || 'https://www.youtube.com',
    }
}
