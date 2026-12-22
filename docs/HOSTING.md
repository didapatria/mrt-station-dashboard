# Hosting

The app runs as one container on the server of MRT3D Sim, at `https://mrt-dashboard.didapatria.com`. This file describes the image; the server side (compose file, HTTPS, backups, runbook, removal) is in the private repository `mrt3d-sim/platform`, `deploy/MRT-DASHBOARD.md`.

## Image

`Dockerfile` in the root builds the frontend and the API into one image. Express serves the built frontend from `WEB_ROOT`, so there is no nginx and no CORS. CI builds it on every pull request and pushes `ghcr.io/didapatria/mrt-station-dashboard` with the tags `main` and the commit SHA after all tests are green on `main`.

At start it applies the migrations, runs the seed when `RUN_SEED=true` (it only adds what is missing), and starts the API.

| Variable | Meaning |
|---|---|
| `POSTGRES_DSN` or `DATABASE_URL` | Address of the database. Required |
| `JWT_SECRET` | Signs the sign-in tokens. Required |
| `CORS_ORIGIN` | The public address |
| `TRUST_PROXY` | Number of proxies in front, so that the rate limits count per visitor |
| `DEMO_LOGIN=true` | Shows "Open the demo" on the sign-in page |
| `REGISTRATION=open` | Lets anybody sign up, as a viewer. Closed in production without it |
| `RUN_SEED=true` | Adds missing demo data at every start |

## Who can do what

- **Visitors** open the shared demo account with one click. It has no password that anybody knows, its role is `VIEWER`, and the API refuses every write with its token.
- **Sign-up is closed**, also through Google. So the site stores no address of a visitor, and nobody can leave text on it.
- **The admin** is `admin@example.com`. The seed gives it a random password that is not shown. To sign in as admin, run one of these in the container, in a terminal:

```bash
node dist/scripts/account.js you@example.com ADMIN   # makes the account, or promotes it, with a new password
node dist/scripts/account.js you@example.com         # only a new password; the role stays
```

The password is shown once and never written to a log; without a terminal the command stops and changes nothing. An address counts with its capitals: the first line says `New account` or `Existing account`, so a typing mistake shows. To promote somebody without a new password, use the Users page.

Every page has the notice "Concept/demo — not an official MRT Jakarta product. All operational data is simulated."

## Try the image locally

```bash
docker build -t station-demo .
docker network create demo
docker run -d --name demo-db --network demo -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine
docker run --rm --network demo -p 127.0.0.1:3000:3000 -e POSTGRES_DSN=postgresql://postgres@demo-db/postgres \
  -e JWT_SECRET=$(openssl rand -hex 32) -e DEMO_LOGIN=true -e RUN_SEED=true station-demo
```
