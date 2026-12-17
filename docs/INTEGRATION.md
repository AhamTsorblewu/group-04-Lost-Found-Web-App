# Frontend and backend integration

How the Figma frontend (`Frontend/`) talks to the Express API (`Backend/`), the decisions behind
it, and what is known not to work. Written for developers joining the project.

## How it fits together

```
browser ──► Vite (dev/preview) or your web server ──► /api, /uploads ──► Express ──► MongoDB
            serves the app, same origin                 proxied            (Backend/)
```

- The app calls `/api/...` on **its own origin**. In development and preview, Vite forwards `/api`
  and `/uploads` to the Express server (`BACKEND_URL`, default `http://localhost:3000`). In
  production, put the built app (`Frontend/dist`) and a reverse proxy for `/api` and `/uploads`
  behind one hostname. This keeps the session cookie first-party.
- Authentication is the backend's httpOnly `token` cookie. The login response carries only the
  user, never the token, so the frontend never sees it and stores nothing in `localStorage`. The only thing kept in `sessionStorage` is the hash of the
  Browse page you came from.
- The design (CSS, layouts, components) is the Figma export. Screens were split out of the single
  exported `App.tsx` but their markup and classes were kept.

## Frontend layout (`Frontend/src`)

| Folder | What lives there |
| --- | --- |
| `api/` | A typed client (`client.ts`: JSON and multipart, envelopes, `ApiError` with field errors) and one module per backend area (`auth`, `items`, `claims`, `notifications`, `users`, `admin`, `stats`). |
| `config/` | `AppConfig` loads the backend's rules from `GET /api/config` once and provides them to every screen (`useConfig()`). |
| `auth/` | `AuthProvider` (reads `/auth/me`, sign in/out, expired-session notice) and `RequireRole`. |
| `hooks/`, `lib/` | Data hooks, formatting, router, upload validation, claim/notification/admin helpers. |
| `components/` | Shared components, including `States` (loading, empty, error) and the admin tables. |
| `pages/`, `pages/admin/` | One file per screen. |
| `types/api.ts` | The shapes the API returns. `types/ui.ts` holds only the `Route` union. |

Data fetching is TanStack Query. The hash router (`lib/router.ts`) was kept, as the Figma
prototype used it. Routes are guarded in `App.tsx`: user routes need a session, admin routes need
the `admin` role (`RequireRole`). The server still decides every request; the guards only stop the
screens from rendering.

## Decisions worth knowing

1. **Same-origin proxy instead of CORS.** Simpler cookies and no cross-site cookie problems in the
   browser. CORS (`CLIENT_URL`) is still configured for deployments that split the origins.
2. **Private data never sits in the cache after a session ends.** Claims, my-items,
   notifications and everything under `admin` are cleared on sign-in, sign-out and an expired
   session, and are refetched on every visit (`staleTime: 0`).
3. **`VERIFICATION_REQUIRED` and `ACCOUNT_SUSPENDED` are handled in one place** (query/mutation
   cache and `AuthProvider`): the first sends the student to the verify screen, the second signs
   them out with an explanation.
4. **Nothing is invented.** Where the backend has no endpoint or field, the control is disabled
   with a note, or removed, rather than faked (see "Known limitations").
5. **The expected verification answer is write-only.** The edit form never receives it and only
   sends a new one if the owner types one.
6. **Admin statistics are only what `/admin/stats` reports.** The overview's activity chart uses
   a `daily` series that was added to that endpoint (see below); there are no invented rates or
   trends.
7. **Dev-only screen.** "System states" (`#systems`) shows the loading/empty/error designs and is
   only reachable in development builds.
8. **The backend owns the application's rules; the frontend reads them.** Categories, statuses,
   field lengths, upload limits, which claims are open or disputable and the registration options
   are defined once in `Backend/config/constants.js` and served at `GET /api/config`. The frontend
   fetches them before it renders (`config/AppConfig.tsx`, `useConfig()`), so a limit changed in
   the backend is the limit in every form. Settings that differ per deployment are environment
   variables read through `Backend/config/settings.js` and listed in `Backend/.env.example`. See
   [HARDCODED_VALUES_AUDIT.md](HARDCODED_VALUES_AUDIT.md) for what is configurable and what was
   deliberately left fixed.

## Changes made to the backend

Only where the integration needed it, each with a test:

| Change | Why |
| --- | --- |
| `?q=` on `GET /items` matches part of a word and treats input literally | The Figma search is a text box, not a full-word filter; regex characters in input were also unsafe. |
| `code: "ACCOUNT_SUSPENDED"` on suspended responses | The client needs to tell a suspension from other 403s. |
| Proof files are returned as `{ index, url, format }` | The review screens show images and PDFs differently. |
| Marking a claim returned first reserves the item (`claimed` → `returned`) | A listing an admin had removed could be brought back by marking its claim returned. |
| `GET /admin/stats` returns `daily` (7 UTC days, oldest first, zero-filled) | The overview chart needs posted/returned per day; deriving it in the browser would need every item. |
| CSRF check on cookie sessions (`middleware/csrf.js`) | See below. |
| Rate limits reworked (`app.js`) | See below. |
| `index.js` reports a failed `listen` | A busy port used to crash without a clear message. |
| `CLIENT_URL` is trimmed of trailing slashes | `https://app.example/` never matched a browser's `Origin`, so CORS failed with no hint why. |
| `config/checkEnv.js`, run at start-up in production only | A `JWT_SECRET` under 32 characters stops the server; warns about local storage without `UPLOAD_DIR`, an unset `TRUST_PROXY`, `TRUST_PROXY=true` and a missing `CLIENT_URL`. |
| Signing out revokes the session token (`models/revokedToken.js`, `middleware/authmiddleware.js`) | A copied token used to stay valid for its full 12 hours after logout. See "Sessions". |
| The login response no longer contains the token | The cookie is the session; a token in the body only gave scripts something to steal. Tests and the Postman collection read it from `Set-Cookie`. |
| Local photo addresses are stored as `/uploads/items/<name>` | They used to include the server's host and port, so they broke when either changed. See "File storage in production". |
| Cloudinary PDFs are stored as `raw` files named `<id>.pdf` | That is how Cloudinary names raw files. **Not yet checked against a real account**; see below. |

### Sessions

Every login signs a token with a unique id (`jti`). Signing out writes that id to the
`revokedtokens` collection, whose TTL index deletes the entry when the token would have expired
anyway, so the list never grows beyond 12 hours of sign-outs. `authMiddleware` rejects a revoked
token with `401`, whether it arrives as the cookie or as a Bearer header, and rejects tokens that
carry no `jti`. Other sessions of the same person are untouched. The collection is created
automatically on first use. Tokens issued before this change have no `jti`, so everyone signs in
once after the upgrade. Signing out twice, or with an already-ended session, answers `401`; the
frontend treats that as "already signed out".

### CSRF

In production the cookie is `SameSite=None`, so a page on another site could make a logged-in
browser send state-changing requests. Every non-GET request that arrives with the session cookie
(and no `Authorization` header) must now carry an `X-Requested-With` header. A browser can't add
that header on a cross-site request without a CORS preflight, and CORS only allows `CLIENT_URL`.
The frontend client sends `X-Requested-With: findit-web` on every request. Scripts that use a
Bearer token are unaffected. Rejected requests get `403` with `code: "CSRF_REJECTED"`.

### Rate limits

- Whole API: 1500 requests per IP per 15 minutes (`RATE_LIMIT_MAX`). The old default of 300 was
  below what a few page loads use on a campus network.
- Sign-in: only **failed** attempts count. 10 per account and address (`AUTH_RATE_LIMIT_MAX`) and
  a wider 5× limit per address, so one machine can't try many accounts.
- Sign-up: 20 per address per hour (`REGISTER_RATE_LIMIT_MAX`).
- Behind a proxy set `TRUST_PROXY`; see "Hosting" below.

## File storage in production

`STORAGE_DRIVER=local` (the default) writes to `Backend/uploads`. That is fine for development but
**is lost on hosts with an ephemeral disk** (Render's free tier, most containers). For production
use either:

- `STORAGE_DRIVER=cloudinary` with `CLOUDINARY_URL` — item photos are public, claim proof and
  verification documents are uploaded as `authenticated` assets and reached only through the API,
  which checks access first and redirects to a short-lived signed link; or
- local storage on a persistent disk, with `UPLOAD_DIR` pointing at it.

### Photo and file addresses

Nothing the backend stores contains a host name or port.

- Local photos are stored and returned as `/uploads/items/<random>.<ext>`. The browser resolves
  that against the origin that served the page (same-origin deployment). When the frontend is built
  with an absolute `VITE_API_BASE_URL`, `fileUrl()` / `photoUrl()` (`Frontend/src/api/client.ts`,
  `lib/format.ts`) resolve it against the API's origin instead. Every place that shows a photo goes
  through them.
- Cloudinary photos are absolute `https://res.cloudinary.com/...` URLs and are never rewritten.
- Claim proof and verification documents are API paths (`/api/...`), resolved the same way.
- `SERVER_URL` is no longer read. Photos saved by older versions carry an absolute address;
  they keep their old host (which is why they would break) but can still be deleted. If you have
  any, find them with `db.items.find({images: /^https?:\/\/[^/]+\/uploads\//})` (Cloudinary URLs do not
  match) and strip everything before `/uploads/`. No schema migration is needed.

Private files are sent with `Cross-Origin-Resource-Policy: cross-origin` so the frontend can show
them in an `<img>` when it is served from another origin. If you serve everything from one
origin you can tighten this to `same-origin` in `services/storage/local.js`.

### Verifying Cloudinary (not done yet)

The Cloudinary driver is covered by 11 tests against a **mocked** SDK (`tests/cloudinary.test.js`):
they prove the options we send and the keys we store, not that Cloudinary accepts them. Nothing has
run against a real account, so treat Cloudinary as **unverified**.

To verify it with a **development / free account** (never production credentials):

1. Create a throwaway Cloudinary account (or a separate product environment) and copy its
   `CLOUDINARY_URL` from the dashboard.
2. Put it in `Backend/.env` (git-ignored) as `CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud>`,
   or export it in your shell for one run. Do not paste it into chat, issues or commits.
3. `cd Backend && npm run check-cloudinary -- --i-confirm-this-is-a-development-account`

The script uploads, fetches, downloads through the signed link, checks that unsigned access and a
tampered id are refused, deletes everything it created and confirms through the Admin API that it
is gone. It prints only the cloud name and PASS/FAIL lines, scrubs the key and secret from
anything it prints, and refuses to run when `NODE_ENV=production`. On a host, put
`CLOUDINARY_URL` in the platform's secret store rather than a file.

## Hosting

Nothing here assumes a particular host; settle these once you know where it will run.

### `TRUST_PROXY`

Express needs to know how many proxies sit between the browser and the app, otherwise every
visitor appears to come from the proxy's address and shares one rate limit (and one sign-in lockout).
Unset, it defaults to `1` in production and `0` elsewhere; production start-up now warns when it
is unset so the choice is deliberate.

| Value | Use when |
| --- | --- |
| `0` | The app is reached directly, with nothing in front (a VM with an open port). |
| `1` | One reverse proxy or platform router (nginx, Caddy, most PaaS). |
| `2` | A CDN in front of such a router (e.g. Cloudflare + a PaaS). |
| `true` | Never. It trusts anything in `X-Forwarded-For`, so a client can pick its own address and walk around the limits. |

To check it once deployed: make 11 failed sign-ins for one email from your own connection. You
should get `429`, while a sign-in from another connection still answers `401`. If everyone is
blocked together the value is too low; if limits never trigger it is too high or the proxy is
not forwarding `X-Forwarded-For`.

### Same origin (recommended)

One hostname serves the built app (`Frontend/dist`) and forwards `/api/*` and `/uploads/*` to
Express.

- Build with no `VITE_API_BASE_URL`.
- `CLIENT_URL` and CORS are not needed. If you leave `CLIENT_URL` unset, no cross-origin access is
  allowed, which is correct here.
- HTTPS is required (the production cookie is `Secure`).
- Set `TRUST_PROXY` to the number of proxies, and `UPLOAD_DIR` (persistent) or Cloudinary.

### Split origin (app and API on different hostnames)

Supported by the code (CORS with credentials, `SameSite=None` cookie, CSRF header, absolute file
URLs) but **never exercised against a real second origin**.

- Build the frontend with `VITE_API_BASE_URL=https://api.example.com/api`.
- Set `CLIENT_URL=https://app.example.com` on the API: exact origin, no path.
- Both must be HTTPS.
- Browsers increasingly block third-party cookies. Put both under one registered domain
  (`app.example.com` and `api.example.com`) so the cookie is same-site; on unrelated domains
  (`x.vercel.app` and `y.onrender.com`) sign-in may silently fail in Safari and some Chrome
  settings, and claim-proof images (loaded with the cookie) will not show.
- Set `TRUST_PROXY` for the API host as above.

## Decisions for the project owner

Both are off by default, and neither has been changed.

**`REQUIRE_VERIFICATION=true`** — students whose identity has not been approved by an admin cannot
post items or submit claims (the API answers `VERIFICATION_REQUIRED` and the frontend sends them to
the verification screen). Browsing stays open and admins are exempt. It adds a review queue for
admins and a delay before a new user can post.

**`ALLOWED_EMAIL_DOMAIN=<domain>`** — sign-up only accepts addresses ending in `@<domain>`. It takes
one domain, so `st.ug.edu.gh` excludes staff on `@ug.edu.gh`. It applies at registration only. There
is no email verification, so it shows someone *typed* a university address, not that they own the
mailbox; the admin-reviewed student ID is the real identity check.

For a university-only app the safest combination is both: `ALLOWED_EMAIL_DOMAIN=st.ug.edu.gh`
(add staff separately if wanted) and `REQUIRE_VERIFICATION=true`. That is a recommendation; the
decision, and whether staff should be allowed, is yours.

## Running everything

```
# Backend (needs MongoDB; or `npm run dev:memory` for a throwaway in-memory database)
cd Backend && npm install && cp .env.example .env   # fill in MONGODB_URI and JWT_SECRET
npm run create-admin
npm run dev

# Frontend (the repo pins pnpm 10)
cd Frontend && npx pnpm@10.34.3 install
BACKEND_URL=http://localhost:3000 npx pnpm@10.34.3 dev     # http://localhost:8443
```

## Tests

| Suite | Command | Covers |
| --- | --- | --- |
| Backend (Jest + Supertest, in-memory MongoDB) | `cd Backend && npm test` | API, validation, auth and authorisation, uploads, claims, admin, CSRF, rate limits |
| Frontend unit | `cd Frontend && npm test` | API client, router, uploads, claim/notification/admin helpers |
| End to end | `cd Frontend && npm run test:e2e` | Real browser (installed Chrome via `playwright-core`) against a real backend on an in-memory database: auth, posting, claims, disputes, notifications, verification, every admin screen, CSRF, responsive overflow checks |
| Types | `cd Frontend && npm run typecheck` | Strict TypeScript |

The end-to-end suite starts and stops its own backend and Vite server and does not read `.env` or
touch a real database.

## Known limitations

These parts of the Figma design have no backend behind them. They are shown disabled (with an
explanation) or left out:

- Private notes on a listing, "Save draft", profile photo, notification preferences and password
  change. The controls are disabled and say "Not available yet". The in-app notifications about
  claims, disputes and listings are always on, and the profile says so. See
  [HARDCODED_VALUES_AUDIT.md](HARDCODED_VALUES_AUDIT.md) section 9.
- Admin audit log: free-text search, date range and export (the endpoint filters by event group,
  record type and actor only). Item list sorting.
- Lost items have no claim flow, so the contact action on a lost item is a dead end by design of
  the current API.
- No email verification and no password reset.
- "Close listing" is blocked while a claim on it is approved; hand it over (mark returned) first.
- Cloudinary has never been run against a real account (the test suites use local storage or a
  mocked SDK); `npm run check-cloudinary` exists to do it. The split-origin deployment has never
  been run either. The pre-deployment audit did run the app against a real MongoDB Atlas cluster; see
  [PRE_DEPLOYMENT_AUDIT.md](PRE_DEPLOYMENT_AUDIT.md) for the results and the open risks.
