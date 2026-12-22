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
| `GOOGLE_CLIENT_ID` | Client ID of the OAuth client at Google Cloud. Shows the Google button and is the only audience the API accepts. Empty: no button. Not a secret |
| `REGISTRATION=open` | Lets anybody sign up, as a viewer. Closed in production without it |
| `RUN_SEED=true` | Adds missing demo data at every start |

## Who can do what

- **Visitors** open the shared demo account with one click. It has no password that anybody knows, its role is `VIEWER`, and the API refuses every write with its token.
- **Sign-up is closed**, also through Google. So the site stores no address of a visitor, and nobody can leave text on it.
- **The admin** is `admin@example.com`. The seed gives it a random password that is not shown. To sign in as admin, run one of these in the container, in a terminal:

```bash
node dist/scripts/account.js you@example.com ADMIN   # makes the account, or promotes it, with a new password
node dist/scripts/account.js you@example.com ADMIN "Full Name"   # the same, and sets the name
node dist/scripts/account.js you@example.com         # only a new password; the role stays
```

The password is shown once and never written to a log; without a terminal the command stops and changes nothing. An address counts with its capitals: the first line says `New account` or `Existing account`, so a typing mistake shows. To promote somebody without a new password, use the Users page.

## Sign in with Google

Only for accounts that already exist: the address that Google has verified must be the address of an account, with the same capitals. Nobody gets a new account this way while sign-up is closed; they read that there is no account.

It needs four things:

1. **Google Cloud**, APIs & Services → Credentials: an OAuth client of the type "Web application" with the public address (for example `https://mrt-dashboard.didapatria.com`, without a path) under "Authorized JavaScript origins". No redirect URI, because the button uses a window and not a redirect. While the consent screen is in "Testing", only its test users can sign in.
2. **`GOOGLE_CLIENT_ID`** in the environment of the container. The page asks the API for it, so the image needs no new build. The client secret is not used.
3. **A way out to `www.googleapis.com` and `lh3.googleusercontent.com`**: the API reads the public keys of Google at the first and copies the picture of the account from the second. It needs no other address: the server lets the container reach only these two, through a forwarder (`deploy/compose.mrt-dashboard.yml` in `mrt3d-sim/platform`). Without the second only the picture is missing. On a network without a way out every sign-in ends with 401, and the log says `Failed to retrieve verification certificates`.
4. **Headers**: the app sends them itself (`Content-Security-Policy` allows `accounts.google.com/gsi/`, `Cross-Origin-Opener-Policy` is `same-origin-allow-popups`). A proxy must not replace them.

Every page has the notice "Concept/demo — not an official MRT Jakarta product. All operational data is simulated."

## Try the image locally

```bash
docker build -t station-demo .
docker network create demo
docker run -d --name demo-db --network demo -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine
docker run --rm --network demo -p 127.0.0.1:3000:3000 -e POSTGRES_DSN=postgresql://postgres@demo-db/postgres \
  -e JWT_SECRET=$(openssl rand -hex 32) -e DEMO_LOGIN=true -e RUN_SEED=true station-demo
```
