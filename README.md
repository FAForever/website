![Docker](https://github.com/FAForever/website/actions/workflows/release.yml/badge.svg?branch=develop)
[![GitHub license](https://img.shields.io/github/license/FAForever/website)](https://github.com/FAForever/website)

# FAForever website

The source of [faforever.com](https://www.faforever.com). The FAForever Association voted on its two purposes:

1. Bring new players to FAForever: registration, documentation and support.
2. Promote the community: clans, maps, mods, tournaments and so on.

## Start it

You need [Node.js](https://nodejs.org) 24.12 or newer, and nothing else:

```sh
npm install
npm run dev:mock
```

Open http://localhost:3000. The FAF API, login and GitHub are replaced by [dev/mock.ts](dev/mock.ts), so everything works without credentials. News and content creators come from FAF's public WordPress; without a connection you see sample articles. The leaderboards are samples from 2023. Logging in makes you "Mock_Commander". Type `wrong` as a password to see an error. The server restarts when you save a file.

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev:mock`  | Website with mocked services                                    |
| `npm run dev:live`  | The same with real leaderboards and clans, after a login to FAF |
| `npm run dev`       | Website with the services set in `.env` (copy `.env.example`)   |
| `npm test`          | Tests, including complete user journeys against the mocks       |
| `npm run typecheck` | TypeScript                                                      |
| `npm run format`    | Prettier                                                        |

### With a local faf-stack

With the [faf-stack](https://github.com/FAForever/faf-stack) running:

```sh
docker compose -f ../faf-stack/docker-compose.yml stop faf-website
cp -n .env.faf-stack .env
docker compose up --build
```

Then open http://localhost:8020.

## How it works

The server renders HTML. Pages work without JavaScript; the small script in `public/js` only adds comfort. There is no build step: Node runs the TypeScript files as they are, and browsers get the CSS and JavaScript as they are.

```
src/server.ts    starts everything
src/app.ts       security headers, static files, list of routes
src/config.ts    environment variables, see .env.example
src/routes/      what happens for each address
src/views/       HTML
src/i18n/        every text on the site
src/content/     rules, privacy statement and other documents (Markdown)
src/data/        reads and changes data of the FAF API, WordPress, YouTube and GitHub
src/lib/         cache, encrypted cookies, API client
public/          css, js, fonts and images
dev/             mocked services
```

- **Leaderboards** and running league seasons are updated every 5 minutes, also without visitors. Only changed ratings are read; once an hour everything is.
- **Data** from other services is cached in memory and refreshed in the background. If a service fails, visitors keep seeing the last known data.
- **Sessions** live in an encrypted cookie. The website stores nothing, so it can be restarted or scaled at any time. Changing `SESSION_SECRET_KEY` logs everyone out.
- **Security**: all changes are POST requests that must come from this site, values are escaped automatically in `html` templates, and `raw()` is reserved for content written by the FAF team.

### Why so few dependencies

The website is maintained by volunteers, and most work on its predecessor went into updating packages. This one has three at runtime, none of which has dependencies of its own: [Hono](https://hono.dev) with its Node.js adapter for routing, and [marked](https://marked.js.org) for Markdown. Please think twice before adding a fourth.

## Common tasks

- **Change a text**: [src/i18n/en.ts](src/i18n/en.ts). Texts never belong in the views.
- **Change the rules or another document**: the Markdown files in [src/content](src/content).
- **Add a language**: copy `en.ts`, translate it and register it in [src/i18n/index.ts](src/i18n/index.ts). TypeScript reports missing texts.
- **Team leads and the association's board** are listed in [src/data/teams.ts](src/data/teams.ts). Change them together with the wiki.
- **Content creators** are listed in [src/data/creators.ts](src/data/creators.ts), their texts in the i18n catalog. The website reads each channel's YouTube feed every hour and hides whoever has not published anything for half a year.
- **News and tournaments** are edited in WordPress, not here. The home page and `/news` show the items of the news hub and pick up changes within 15 minutes.

## Release

Pushing to `develop` or pushing a tag publishes the Docker image `faforever/faf-website`.
