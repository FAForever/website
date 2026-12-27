import * as oidc from 'openid-client'
import type { Config } from '../config.ts'

/** Ory Hydra, as seen by one of the website's two OAuth clients. */
export function hydra(
    { issuer, url, publicUrl }: Config['oauth'],
    client: { clientId: string; clientSecret: string }
): oidc.Configuration {
    // Not discovered, because Hydra only announces its public addresses.
    const configuration = new oidc.Configuration(
        {
            issuer,
            authorization_endpoint: `${publicUrl}/oauth2/auth`,
            token_endpoint: `${url}/oauth2/token`,
        },
        client.clientId,
        undefined,
        // Hydra is configured for client_secret_post, not HTTP basic auth.
        oidc.ClientSecretPost(client.clientSecret)
    )
    configuration.timeout = 20
    // Inside the cluster and during development Hydra is reached without TLS.
    if (url.startsWith('http:') || publicUrl.startsWith('http:'))
        oidc.allowInsecureRequests(configuration)
    return configuration
}
