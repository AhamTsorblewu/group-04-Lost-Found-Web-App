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
- Authentication is the backend's httpOnly `token` cookie. The frontend never sees the token and
  stores nothing in `localStorage`. The only thing kept in `sessionStorage` is the hash of the
  Browse page you came from.
- The design (CSS, layouts, components) is the Figma export. Screens were split out of the single
  exported `App.tsx` but their markup and classes were kept.

## Frontend layout (`Frontend/src`)

| Folder | What lives there |
| --- | --- |
| `api/` | A typed client (`client.ts`: JSON and multipart, envelopes, `ApiError` with field errors) and one module per backend area (`auth`, `items`, `claims`, `notifications`, `users`, `admin`, `stats`). |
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
| `config/checkEnv.js`, run at start-up in production only | A `JWT_SECRET` under 32 characters stops the server; warns about local storage without `UPLOAD_DIR` or `SERVER_URL`, `TRUST_PROXY=true` and a missing `CLIENT_URL`. |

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
- Behind a proxy set `TRUST_PROXY` (default `1` in production) or every visitor shares one limit.

## File storage in production

`STORAGE_DRIVER=local` (the default) writes to `Backend/uploads`. That is fine for development but
**is lost on hosts with an ephemeral disk** (Render's free tier, most containers). For production
use either:

- `STORAGE_DRIVER=cloudinary` with `CLOUDINARY_URL` — item photos are public, claim proof and
  verification documents are uploaded as `authenticated` assets and reached only through the API,
  which checks access first and redirects to a short-lived signed link; or
- local storage on a persistent disk, with `UPLOAD_DIR` pointing at it and `SERVER_URL` set to the
  public origin.

Private files are sent with `Cross-Origin-Resource-Policy: cross-origin` so the frontend can show
them in an `<img>` when it is served from another origin. If you serve everything from one
origin you can tighten this to `same-origin` in `services/storage/local.js`.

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
  change.
- Admin audit log: free-text search, date range and export (the endpoint filters by event group,
  record type and actor only). Item list sorting.
- Lost items have no claim flow, so the contact action on a lost item is a dead end by design of
  the current API.
- No email verification and no password reset.
- "Close listing" is blocked while a claim on it is approved; hand it over (mark returned) first.
- Cloudinary has never been run against a real account (the test suites use local storage). The
  pre-deployment audit did run the app against a real MongoDB Atlas cluster; see
  [PRE_DEPLOYMENT_AUDIT.md](PRE_DEPLOYMENT_AUDIT.md) for the results, the open risks and the exact
  Cloudinary test to run.
