# Decisions

Newest first.

| Date | Decision | Why |
|---|---|---|
| 2026-12-22 | Audit only, no deployment. Findings and hosting plan: `docs/AUDIT-2026-12.md`. | The owner decides about hosting. |
| 2026-12-22 | Recommended hosting: Vercel, Neon and Fly.io, not the MRT3D Sim server. | Almost free, and a demo with open findings stays away from the live project. |
| 2026-12-22 | Nothing deploys on push. Deploys start by hand from the CI workflow; Vercel's Git deployments are off. | A push must not publish the app before the open findings are closed. |
| 2026-12-22 | Neutral teal design, own wordmark, disclaimer on every page, no sponsor names. | The author works at PT MRT Jakarta; the project must not look official. |
| 2026-12-22 | The repository keeps its name. | Renaming breaks links, and the README says at the top that it is a demo. |
| 2026-12-22 | Git history is not rewritten, although it holds an old JWT secret and development passwords. | They protect nothing that runs today and must not be used again. |
| 2026-12-22 | Stay on Prisma 6 for now, with four known findings in its command line tools. | Prisma 7 is a major change and those tools do not handle requests. |
