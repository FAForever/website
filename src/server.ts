import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createServices, keepRankingsFresh, warmUp } from './services.ts'

const services = createServices(loadConfig(process.env))
warmUp(services)
keepRankingsFresh(services)

const server = serve(
    { fetch: createApp(services).fetch, port: services.config.port },
    ({ port }) => console.log(`Listening on port ${port}`)
)

for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
        server.close(() => process.exit(0))
        // Do not let open connections hold up a deployment.
        setTimeout(() => process.exit(0), 5_000).unref()
    })
