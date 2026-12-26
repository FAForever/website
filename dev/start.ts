/**
 * `npm run dev:mock`: the website with mocked services. News and content
 * creators are the real ones, as FAF's WordPress is public. The leaderboards are
 * samples from 2023; `npm run dev:live` shows the real ones.
 */
import { startWebsite } from './website.ts'

await startWebsite({
    host: 'localhost',
    port: Number(process.env.PORT ?? 3000),
    mockPort: 3010,
})
