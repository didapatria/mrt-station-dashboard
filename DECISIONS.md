# Decisions

Newest first.

| Date | Decision | Why |
|---|---|---|
| 2026-12-22 | Hover colours are CSS, never `whileHover` with a colour. | Framer Motion leaves the colour it returns to as an inline style, so a card that was hovered in the light theme stayed white in the dark one. |
| 2026-12-22 | A query without data shows `ErrorState` with a retry; TanStack Query runs with `networkMode: "always"`. | Pages looked empty at the request limit. While offline the default waits silently, which looks empty too. |
| 2026-12-22 | The status on the sign-in page and in the sidebar comes from `/api/public/system-status`; a failed request reads as unknown. | "OPERATIONAL" was fixed text, also during an incident. It describes the simulated line. |
| 2026-12-22 | Missing translations fail the checks: unknown keys in `tsc`, missing or untranslated Indonesian texts in `locales.test.ts`, hard-coded text in ESLint. | No new dependency. Entries of the changelog, names of permissions in Profile, saved details in the activity log and error texts of the API stay English. |
| 2026-12-22 | The browser shrinks a photo to at most 512 px before the upload; the limit of the server stays at 100 KB. | Pictures live in the database and in the answer of the user list, so they must be small. A name set in Profile gets `name_is_own`, and Google never replaces it. |
| 2026-12-22 | A Google sign-in fills a default name and copies the Google picture into the database (`avatar_from_google`). An own name or an uploaded picture stays. | The page then never loads from the image host of Google, so that host is out of the CSP. The flag lets a new Google picture replace the old copy, never an upload. |
| 2026-12-22 | Positron and Dark get stronger paint in `BaseMapLayer`: yellow toll roads, clear main roads, blue water, brighter dark labels. | Plain Positron looked empty at the default zoom. Bright and Liberty paint every main road orange on beige, which hides the line. |
| 2026-12-22 | Base map from OpenFreeMap (Positron, and Dark in the dark theme), drawn by MapLibre inside Leaflet. | The standard OpenStreetMap tiles are too busy below the stations. CARTO, the first idea, serves no raster tiles without a key since 2026-09-25. OpenFreeMap needs no key and has no limit, but no SLA either: without it the stations show on a plain background. It has vector tiles only, so MapLibre is needed (about 450 kB compressed, loaded only with a map). |
| 2026-12-22 | The Google client ID comes from the API at run time, not from the build. | The image is public and the same for every server; the hosted build never had an ID, so the button was missing. |
| 2026-12-22 | Somebody with a Google address but no account reads so (403). | Google has already proved that the address is theirs, so this tells nothing to strangers. |
| 2026-12-22 | A push to `main` only builds, smoke-tests and publishes the image; the tests run on the pull request. | The ruleset asks for four green checks on an up-to-date branch, so `main` holds exactly what was tested. Without that rule the tests must come back to `main`. |
| 2026-12-22 | The E2E suite runs in four parts, each with its own database; "E2E Tests" is a small job that needs all four. | About nine of ten minutes were the tests themselves, which share one database and cannot run side by side in it. The ruleset keeps its one name. |
| 2026-12-22 | E2E is skipped when a pull request changes only `docs/` and `*.md`. | Nothing in them reaches the app. |
| 2026-12-22 | The account command needs a role for an unknown address, and a terminal to show the password in. | Without a role it quietly made a `VIEWER`, so the owner had no admin account on the server. |
| 2026-12-22 | Both `vercel.json` files are gone. | The Vercel project is deleted. |
| 2026-12-22 | `glob` below `swagger-jsdoc` is raised to 15 by `overrides`. | Closes the moderate findings in `glob` and `minimatch`; the API description stays the same. It can go when `swagger-jsdoc` asks for a fixed version itself. |
| 2026-12-22 | Dependabot skips TypeScript 7 and jest-dom 8 in the frontend. | `typescript-eslint` supports TypeScript below 6.1 only, and jest-dom 8 needs Vitest 5. |
| 2026-12-22 | (Replaced the same day, see above.) Map tiles from OpenStreetMap, with its credit on the map and no copies in the service worker. | Google's tiles were loaded without a key, against its terms. The usage policy of OpenStreetMap forbids offline copies and wants its cache headers followed. |
| 2026-12-22 | No deploy jobs for Fly.io and Vercel any more. (The two `vercel.json` files are gone since, see above.) | The app is hosted as one image. |
| 2026-12-22 | Hosted on the MRT3D Sim server after all, in one container of 256 MB that serves the frontend too. | The open audit points are closed, that server now has a memory limit for every service, and one container needs less than API and nginx apart. Details: `docs/HOSTING.md`. |
| 2026-12-22 | Sign-up is closed in production; visitors use a demo account that can only read, opened with one click. | No personal data of visitors, no text from strangers, nothing to reset at night, and no published password. |
| 2026-12-22 | 600 API requests per address in 15 minutes instead of 100. | A visitor who opened every page reached 100. Sign-in keeps its own limit of 20. |
| 2026-12-22 | Prisma 7 with the `pg` adapter, one client for the process, one Prisma folder. `effect` and `mysql2` are raised by `overrides`. | Closes the four high findings. Before, 14 clients each had their own pool. The overrides can go when Prisma's command line tools ask for fixed versions themselves. |
| 2026-12-22 | TypeScript 7 only in the backend; the frontend stays on 6. | `typescript-eslint` allows TypeScript below 6.1 only, so lint cannot run on 7. |
| 2026-12-22 | New role `VIEWER`, read-only, for every sign-up and first Google sign-in. Only an admin promotes. | `OPERATOR` was the lowest role and may write incidents. |
| 2026-12-22 | Passwords need 12 characters, at sign-in too. | Every published default was shorter, so an old account that still has one is locked until `npm run account` gives it a new password, and no list of old defaults is needed in the code. |
| 2026-12-22 | No default passwords in the seed: from the environment, or random. | A default in a public repository is known to everybody. |
| 2026-12-22 | Audit only, no deployment. Findings and hosting plan: `docs/AUDIT-2026-12.md`. | The owner decides about hosting. |
| 2026-12-22 | (Replaced the same day, see above.) Recommended hosting: Vercel, Neon and Fly.io, not the MRT3D Sim server. | Almost free, and a demo with open findings stays away from the live project. |
| 2026-12-22 | (Deploy jobs removed the same day, see above.) Nothing deploys on push. Deploys start by hand from the CI workflow; Vercel's Git deployments are off. | A push must not publish the app before the open findings are closed. |
| 2026-12-22 | Neutral teal design, own wordmark, disclaimer on every page, no sponsor names. | The author works at PT MRT Jakarta; the project must not look official. |
| 2026-12-22 | The repository keeps its name. | Renaming breaks links, and the README says at the top that it is a demo. |
| 2026-12-22 | Git history is not rewritten, although it holds an old JWT secret and development passwords. | They protect nothing that runs today and must not be used again. |
| 2026-12-22 | (Replaced the same day, see above.) Stay on Prisma 6 for now, with four known findings in its command line tools. | Prisma 7 is a major change and those tools do not handle requests. |
