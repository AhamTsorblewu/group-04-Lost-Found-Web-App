# Pre-deployment audit

**Branch:** `integration/frontend-backend` · **Date:** 2026-12-17 · **Audited commit:** `575642d` (Phase 9), plus the fix commits listed in section 11. **Section 14 is the follow-up written after the first audit and supersedes the status of issues 2, 4 to 8 and the verdict in section 13.**

Every check below is marked:

| Mark | Meaning |
| --- | --- |
| **PASS** | Verified, and the evidence is named. |
| **FAIL** | A problem was found. Section 10 says whether it is fixed. |
| **BLOCKED** | Could not be verified: missing credentials, infrastructure or a decision. Nothing here is counted as passed. |
| **N/A** | Not relevant to this application. |

"Live" means a real server process answering real HTTP requests against a real MongoDB Atlas cluster. "Code review" means the code was read but not run.

---

## 1. Executive summary

The integrated application works end to end against a **real MongoDB Atlas cluster** (MongoDB 8.0.40): registration, sign-in, posting with photos, editing, claims with proof files, review, disputes, notifications, every admin operation, and persistence across a server restart. The authorization model held under every attempt to get round it: 32 protected endpoints reject visitors, 13 admin endpoints reject ordinary users, a forged `role: admin` token is ignored, a suspended account is cut off on its next request, and private files cannot be reached by a direct URL without access.

**202 checks were recorded (live API and real browser): 197 passed, 5 are flagged** (section 10). One of those is already fixed, and three are configuration choices or accepted design limits rather than code defects. No critical or high-severity defect was found.

**Not verified: real Cloudinary.** There are no Cloudinary credentials in this environment, so no live upload, signed download or delete was run. The driver's offline logic was checked, and the exact steps for the live test are in section 4. If the host has an ephemeral disk (most do), Cloudinary is mandatory, so this is the one item that can block a launch.

**Hosting provider is unknown**, so `TRUST_PROXY`, same-origin versus split-origin, `CLIENT_URL`, `SERVER_URL` and the static-site security headers could not be settled. Section 7 lists what each choice requires.

Two defects were fixed and committed (a trailing slash in `CLIENT_URL` silently broke CORS; there was no production guard for a weak `JWT_SECRET` or for local-storage mistakes), and one test-harness bug that made `pnpm test:e2e` fail on this machine.

**Verdict: READY AFTER MINOR FIXES** (section 13). The remaining work is configuration and one credentialed test, not code.

### Scope and method

- Git, history and configuration were inspected first. Work already done (67 backend / 29 unit / 28 e2e / typecheck / build) was re-run once as a baseline, not repeated beyond that.
- **The real `findit` database was never written to.** Because its name does not prove it is a development database, the live tests ran in a throwaway database (`findit_audit_<random>`) on the same cluster. It was dropped afterwards, and the `findit` collection counts were identical before and after (3 users, 11 items, 0 claims).
- Test accounts used `@example.test` addresses. No secret was printed or written to a file in the repository.
- Nothing was pushed or merged. No history was rewritten.

---

## 2. Git and repository audit

| Check | Result | Evidence |
| --- | --- | --- |
| Branch is `integration/frontend-backend` | **PASS** | `git branch --show-current` |
| All implementation phases committed | **PASS** | Phases 0 to 9 are present (`39df31a` to `575642d`), on top of the unmodified Figma baseline `f6a91c2`. That is ten phase commits, not nine, because Phase 0 is counted. |
| No unexpected uncommitted changes | **PASS, with a note** | One file was already modified before the audit started: `Frontend/src/components/Footer.tsx` changes `© 2025` to `© 2026`. It is harmless and appears to be yours, so it was left alone and not committed. Decide whether to commit it. |
| No `.env`, credentials or connection strings committed | **PASS** | The Atlas password, cluster host, `JWT_SECRET` and admin credentials were searched for in every revision on every branch: 0 commits contain them. No `.env`, `.pem` or `.key` path was ever committed. (A search for the Atlas *username* matched 8 commits. It is a short generic word, so that is a false positive.) `.env.example` holds placeholders only. |
| `.gitignore` covers sensitive and generated files | **PASS** | `Backend/.gitignore` covers `.env*`, `node_modules/` and `uploads/`. `Frontend/.gitignore` covers `.env*`, `node_modules/`, `dist/`, logs and tool state. `git check-ignore` confirmed `Backend/.env` and `Frontend/dist` are ignored. The root `.gitignore` only lists two doc files, so a `.env` placed in the repository root would not be ignored. Low risk, because nothing reads one there. |
| Git LFS configuration | **PASS** | `Frontend/.gitattributes` routes image, font and PDF types to LFS, but `Frontend/public/.gitattributes` deliberately excludes `public/assets/**` and `favicon.png` (`-filter`). `git lfs ls-files` is empty and `git check-attr` shows the filter unset, so the app images are ordinary blobs and a checkout without `git-lfs` still shows them. The rules and the committed files agree. |
| Frontend assets committed correctly | **PASS** | 14 images are tracked as real blobs. |
| Suspicious or unnecessary changes in history | **PASS, with notes** | Each phase commit is a coherent feature. The Figma stylesheet `Frontend/src/index.css` changed by **185 insertions and 0 deletions** since the baseline, all for loading, error, disabled and empty states, so the original design rules are untouched. Note: 11 sample photos in `Frontend/public/assets/` (about 0.55 MB: `economics-textbook.jpg` and the 10 files in `items/`) are no longer referenced by any code now that the mock data is gone. Only `findit-hero.jpg` and `no-photo.svg` are used. They ship in `dist/` as dead weight. They were not deleted. |

---

## 3. MongoDB verification

**Connection:** **PASS.** The existing `MONGODB_URI` connects to an Atlas replica set (3 hosts, MongoDB 8.0.40) in about 1 second. `findit` holds seed data only (3 users, 11 photo-less items, no claims, notifications or audit entries), so it looks like a development database, but that cannot be proven. All writes therefore went to a throwaway database on the same cluster.

| Check | Result | Evidence |
| --- | --- | --- |
| Registration (validation, duplicates, no hash in response, mass-assignment of `role` ignored) | **PASS** | live |
| Login, logout, `/auth/me`; unknown email and wrong password give the same 401 | **PASS** | live |
| Item create (3 photos), list, detail, search, filters, pagination | **PASS** | live |
| Item edit (owner only), drop a photo, remove, removed items hidden publicly | **PASS** | live |
| Claim submit (PDF and image proof), duplicate refused, own item refused | **PASS** | live |
| Claim review, approve, mark returned, reject, dispute, admin resolve | **PASS** | live |
| Notifications (created, listed, paged, mark one and all read, others' refused) | **PASS** | live |
| Admin: stats, item/claim/user lists, verification review, suspend and reactivate, remove listing, audit log | **PASS** | live |
| References are consistent: every claim points at a real item, claimant and finder, and `claim.finder` equals `item.postedBy`; notifications and audit entries point at real users | **PASS** | queried the collections directly |
| Secrets at rest: passwords and verification answers are bcrypt hashes; proof keys are opaque `local:` keys | **PASS** | queried directly |
| Unique indexes exist on the real cluster (`users.email`, `users.studentId`, `claims item+claimant`) | **PASS** | `indexes()` on Atlas |
| Data persists across a server restart: login, items, claim with history, notifications, uploaded files, ref counters, and sessions signed before the restart | **PASS** | server stopped and restarted on the same database and `JWT_SECRET` |
| Testing against the `findit` database itself | **N/A** | deliberately not done (see above) |

Not covered: a replica-set failover, Atlas network allow-listing from the production host (the production host's IP must be allowed in Atlas), and load.

---

## 4. Cloudinary and file uploads

**No `CLOUDINARY_URL` is configured here, so nothing that talks to Cloudinary was run.** Local-disk storage was tested live in full.

| Check | Result | Evidence |
| --- | --- | --- |
| Item photo upload (3 together: png, jpg, webp; 2 more through the browser run) and retrieval at the returned URL | **PASS** (local driver) | live |
| Real Cloudinary upload and retrieval | **BLOCKED** | no credentials |
| More than 5 photos | **PASS** | 400 |
| PDF ownership proof (with an image) | **PASS** (local driver) | live |
| Student verification document upload (PNG, PDF) | **PASS** (local driver) | live |
| Size limit | **PASS** | 11 MB file refused with "Each file must be 10 MB or smaller" |
| File type validation | **PASS** | content is sniffed from the bytes: HTML renamed `.png`, an executable labelled `application/pdf`, and a PDF used as a photo were all refused (400) |
| Private file access | **PASS** | proof files: visitor 401, unrelated user 404, claimant 200, finder 200, admin 200; verification document: admin 200, any other user 403, visitor 401. Responses are `no-store` and `nosniff` |
| Private files cannot be reached through `/uploads` | **PASS** | plain, `../`, `%2e%2e` and `..%2f` traversal all failed; no directory listing |
| Cleanup | **PASS** | a failed validation leaves no orphaned file; a dropped photo is deleted from storage |
| Correct URLs in the browser | **PASS** | real Chrome rendered the uploaded photos on the item page, the proof image on the finder's review screen, and the student ID in the admin queue |
| Cloudinary driver logic that needs no network | **PASS** (offline) | with a fake `CLOUDINARY_URL`: private links are signed, expire in 5 minutes, are type `authenticated`, and do not contain the API secret; a foreign key returns 404; only assets under `findit/` can be deleted; the app refuses to start if `CLOUDINARY_URL` is missing or the driver name is unknown |
| Application does not depend on temporary local storage in production | **FAIL (by default), mitigated** | `STORAGE_DRIVER` defaults to `local`, which writes into the app folder and is lost on ephemeral hosts. A start-up warning now fires in production (section 11). The deployment must choose Cloudinary or a persistent disk |
| Stored photo URLs survive a change of host | **FAIL** | with local storage the full `http://host:port/uploads/...` URL is saved in the database at upload time. Photos uploaded through a server on another port rendered as broken images. Cloudinary URLs are permanent, so this is another reason to use it. If you stay on local storage, fix `SERVER_URL` before anyone posts |

### Exact steps to verify Cloudinary (needs a development Cloudinary account)

1. In a throwaway copy of the environment set `STORAGE_DRIVER=cloudinary` and `CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>`. Do not use the production cloud.
2. From `Backend/`, run this (it uses the app's own storage module, uploads three small files, and deletes them again):

```js
// node smoke-storage.js   (delete the file afterwards)
const storage = require("./services/storage");
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
const file = (buffer, mime, ext) => ({ buffer, detected: { mime, ext } });
(async () => {
  const url = await storage.savePublic(file(png, "image/png", ".png"), "items");
  console.log("public photo ->", (await fetch(url)).status, "(expect 200)", url);
  const keys = [await storage.savePrivate(file(png, "image/png", ".png"), "proofs"),
                await storage.savePrivate(file(pdf, "application/pdf", ".pdf"), "proofs")];
  for (const key of keys) {
    const res = { set() {}, redirect(u) { this.u = u; } };
    await storage.sendPrivate(res, key);
    const r = await fetch(res.u);
    console.log(key.split(":")[1], "signed link ->", r.status, r.headers.get("content-type"), "(expect 200 and the right type)");
  }
  // Private assets must not be reachable without a signature (expect 401/403/404, never 200):
  const cloud = process.env.CLOUDINARY_URL.split("@")[1];
  const id = keys[0].split(":").slice(3).join(":");
  console.log("unsigned access ->", (await fetch(`https://res.cloudinary.com/${cloud}/image/authenticated/${id}.png`)).status);
  await storage.removePublic(url);
  for (const key of keys) await storage.removePrivate(key);
  console.log("cleaned up");
})();
```

3. **Pay particular attention to the PDF line.** PDFs are uploaded as Cloudinary `raw` assets and downloaded with a `format` value. If that line is not 200 with `application/pdf`, PDF ownership proof and PDF student IDs will not open. The fix would be to store the extension in the public id for raw assets. It was not changed because it cannot be tested here.
4. Then, through the running app against a dev database: upload an item photo, submit a claim with an image and a PDF, submit a student ID, and open each as the finder and as the admin. Confirm that a second user cannot.
5. Confirm in the Cloudinary console that the proof and verification assets are of type `authenticated` and the item photos are public, and that removing a listing or replacing a photo removes the asset.

---

## 5. Authentication and security

### Authentication

| Check | Result | Evidence |
| --- | --- | --- |
| JWT is signed and verified; expired, wrong-secret, `alg: none`, malformed tokens all give 401 | **PASS** | live |
| A token naming `role: admin` for a normal user gets no admin access (the role is re-read from the database on every request) | **PASS** | live: 403 |
| A valid token for a deleted user | **PASS** | 401 |
| Cookie is `HttpOnly` | **PASS** | observed `Set-Cookie` |
| Cookie lifetime 12 hours | **PASS** | `Max-Age=43200` |
| Production cookie is `Secure` and `SameSite=None` | **PASS (as designed)** | observed `Set-Cookie` with `NODE_ENV=production`. `SameSite=None` exists to allow a split-origin deployment. If you serve everything from one origin, `Lax` would be stronger. CSRF protection (below) already covers the gap |
| Non-production cookie is `SameSite=Lax`, not `Secure` | **PASS (code review)** | `controllers/auth.js` |
| Logout clears the cookie | **PASS** | expired `Set-Cookie` observed |
| Logout revokes the token | **FAIL** | JWTs are stateless. A copied cookie or token still works until it expires (12 h) after logout. See section 10 |
| Login response also returns the raw JWT in the body | **FAIL (low)** | the SPA ignores it; it exists for Postman/Bearer clients. It slightly weakens the point of `HttpOnly` |
| Suspended account: existing session stops on the next request, cannot sign in, cannot post | **PASS** | live: 403 `ACCOUNT_SUSPENDED` |
| Expired session in the UI | **PASS** | e2e: "an expired session sends you to sign in and explains why" |

### Authorization (live)

| Actor | Result |
| --- | --- |
| Visitor | **PASS.** 32 of 32 protected endpoints return 401; public endpoints (health, stats, browse, search) work |
| Normal registered user | **PASS.** 13 of 13 admin endpoints return 403; cannot edit or remove another user's item (403); cannot read another user's claim (404, so references cannot be probed); cannot review, mark returned or dispute a claim they are not part of; cannot mark another user's notification read |
| Verified user | **PASS.** Can post and claim |
| Unverified user | **PASS.** Refused with `VERIFICATION_REQUIRED` **when `REQUIRE_VERIFICATION=true`**. That setting is unset in the current `.env`, which means unverified users *can* post and claim. See section 7 |
| Administrator | **PASS.** Admin endpoints work; cannot suspend themselves; sees claimant and finder contacts; the audit log records actions |
| Suspended user | **PASS.** See above |
| Privilege escalation by mass assignment (`role`, `isVerified`, `status`, `email` in register or `PATCH /users/me`; `status`, `postedBy` on item create) | **PASS.** All ignored |
| Contact details and answer matching | **PASS.** Contact details are released only after approval; the claimant is never told whether their answer matched; the item's verification answer never appears in any response |

### CSRF

**PASS.** Six sampled state-changing endpoints (`POST /items`, `PATCH /users/me`, `DELETE /items/:id`, `POST /users/me/verification`, `POST /auth/logout`, `PATCH /notifications/read-all`) reject a cookie-authenticated request that lacks `X-Requested-With` with `403 CSRF_REJECTED`. The same request with the header succeeds. `GET` is unaffected. Bearer-token requests are exempt, as documented. A foreign origin's CORS preflight is not approved, which is what makes the custom header an effective defence. Login and register carry no cookie so they are not covered (login CSRF is low risk here).

### Rate limiting

| Check | Result |
| --- | --- |
| Failed sign-ins: 10 per account and address per 15 minutes, 11th gets 429 | **PASS** |
| Locking one account does not lock the address out of other accounts | **PASS** |
| Password spraying: about 50 failures from one address across accounts gives 429 for all | **PASS** |
| Successful sign-ins do not use up the budget | **PASS** |
| Registration: 20 per address per hour, 21st gets 429 | **PASS** |
| Whole API limit (`RATE_LIMIT_MAX`) enforced with standard `RateLimit` headers and a JSON message | **PASS** |
| `TRUST_PROXY=0`: a forged `X-Forwarded-For` does not evade the limits | **PASS** |
| `TRUST_PROXY` unset in production defaults to 1 hop, as documented | **PASS** |
| **`TRUST_PROXY=1` with no proxy in front: rotating `X-Forwarded-For` evades every limit** | **FAIL (configuration)**. Five rotating values gave five 401s where the limit should have stopped it. This is expected behaviour of "trust 1 proxy" and is only safe when a real proxy sets the header. See the table in section 7 |

Limits are held in each process's memory, so they reset on restart and are per instance if you run more than one.

### Other

| Check | Result | Evidence |
| --- | --- | --- |
| Input validation | **PASS** | Zod schemas on every route: field errors listed, unknown fields dropped, bad ids give 400 not 500, page and limit bounded |
| NoSQL injection | **PASS** | `{"$ne":null}` in a login body gives 400. `?status[$ne]=x` is inert (Express 5 does not nest query keys and the schema strips it); a plain invalid value gives 400. Search text is escaped before use as a regex |
| File upload security | **PASS** | section 4 |
| Sensitive data in responses | **PASS** | no password hash, verification answer or storage key anywhere, including the admin user list |
| Error messages | **PASS** | malformed JSON gives 400; oversized body 413; unknown route 404; no stack traces or internals in any body |
| Secrets in server logs | **PASS** | logs from all server runs contained no JWT secret or database credentials, and no library warnings |
| Security headers (API) | **PASS** | Helmet: `nosniff`, HSTS, frame options, CSP, referrer policy; `X-Powered-By` is absent |
| Security headers (the frontend's own pages) | **BLOCKED** | Helmet only covers API responses. The static host decides the headers for the app's HTML (CSP, `X-Frame-Options`). Unknown host |
| CORS | **PASS** (after fix) | a foreign origin gets no `Access-Control-Allow-Origin`; `CLIENT_URL` is allowed with credentials; an unset `CLIENT_URL` allows nothing (it fails closed, never `*`). A trailing slash in `CLIENT_URL` previously broke it silently: **fixed** |
| Dependency vulnerabilities | **PASS** for what ships | `npm audit --omit=dev`: 0 vulnerabilities. Frontend `pnpm audit`: none. The full backend tree shows 19 moderate findings, all in dev-only tools (jest, nodemon) |
| XSS sinks in the frontend | **PASS** | no `dangerouslySetInnerHTML`, `innerHTML` or `eval`; `target="_blank"` links carry `rel="noopener noreferrer"`; the post-login `next` redirect accepts only in-app screens |
| Third-party requests | **Note** | the stylesheet loads Google Fonts. A privacy-focused product may want to self-host the fonts, and a CSP would need to allow the font hosts |

---

## 6. API and frontend integration

| Check | Result | Evidence |
| --- | --- | --- |
| Every backend endpoint maps to a frontend call and none points at a missing route | **PASS** | 39 endpoints compared with `Frontend/src/api/` |
| Response shape `{ message?, data }` / `{ message, errors?, code? }` is what the client parses | **PASS** | live responses and the 28 e2e tests |
| Credentials: the browser sends the cookie plus `X-Requested-With`; no token is stored in `localStorage` | **PASS** | code review; browser sessions worked through the same-origin proxy |
| Error handling and server validation messages shown next to fields | **PASS** | e2e: claim form, post form, registration |
| Loading states | **PASS** | 42 page-and-width visits had no stuck spinner and no error state |
| Empty states | **PASS (partial)** | the e2e suite starts from an empty database, so many lists render empty there. Each empty state was not separately enumerated |
| Pagination | **PASS** | API live; UI via e2e (notifications paging, lists) |
| Search and filtering | **PASS** | API live; UI via e2e |
| File uploads from the UI | **PASS** | e2e (student ID submit, rejected and resubmit); browser checks of rendered uploads |
| Notification links | **PASS** | the server emits `/claims/<ref>`, `/admin/claims/<ref>`, `/my-items`, `/profile`; all four map to screens in `lib/notifications.ts`. A finder who opens a claim link is redirected to the review screen |
| Role-based navigation | **PASS** | real Chrome: a visitor opening `#admin` is sent to sign in; a signed-in non-admin sees no admin data; e2e checks menu entries |
| Dev-only "System states" screen is not reachable in production | **PASS** | its text is absent from the production bundle |

### Direct URL access

**PASS.** Opening these by URL (the way a link, a new tab or `<img src>` does) never bypassed authorization:

- `/api/claims/<ref>/proof/<n>`: visitor 401, unrelated user 404, claimant, finder and admin 200.
- `/api/admin/verifications/<id>/document`: admin 200; a signed-in student 403; a visitor 401.
- Private files through `/uploads` (including `../`): never served.

### The two unused endpoints: `GET /api/users` and `PATCH /api/users/:id/status`

Nothing in the frontend calls them, but they are **not dead**: `Backend/tests/users.test.js` and `admin.test.js` exercise them, and both are in `Backend/docs/FindIt-API.postman_collection.json`. They are admin-only and validated, so they are safe. **Recommendation: keep them.** They duplicate `GET /api/admin/users` and `PATCH /api/admin/users/:id/status`, which the app uses. If you want one canonical path, mark them deprecated in the docs first and only then remove them together with their tests. Note that `GET /api/users` is unpaginated, so prefer the admin route once the user count grows. Neither was deleted.

---

## 7. Production configuration

The hosting provider is not known, so nothing below is invented. Items marked BLOCKED depend on that decision.

### Backend variables (`Backend/.env` is for local use; set these on the host)

| Variable | Current local value | Production | Result |
| --- | --- | --- | --- |
| `NODE_ENV` | unset | **must be `production`**. It turns on `Secure`/`SameSite=None` cookies, the default of 1 trusted proxy and the new start-up checks | **BLOCKED** (host setting) |
| `MONGODB_URI` | Atlas, db `findit` | production cluster/database; allow the host's IP in Atlas network access | **PASS** (works); production value **BLOCKED** |
| `JWT_SECRET` | 96 characters | at least 32 random characters. **Enforced at start-up in production now.** Use a different secret from development | **PASS** |
| `CLIENT_URL` | `http://localhost:8443` | the exact origin of the frontend if (and only if) it is on another origin. No path; a trailing slash is now tolerated | **BLOCKED** |
| `SERVER_URL` | `http://localhost:3000` | with local storage, the public origin of the site (baked into photo URLs). Not used by Cloudinary | **Superseded:** photo addresses are now relative and nothing reads `SERVER_URL` any more ([HARDCODED_VALUES_AUDIT.md](HARDCODED_VALUES_AUDIT.md) section 9) |
| `STORAGE_DRIVER` | unset (local) | `cloudinary`, or `local` with `UPLOAD_DIR` on a persistent disk | **BLOCKED** |
| `CLOUDINARY_URL` | unset | required for `cloudinary` | **BLOCKED** |
| `TRUST_PROXY` | unset | see below | **BLOCKED** |
| `REQUIRE_VERIFICATION` | unset (= false) | **decision needed.** While false, unverified students can post and claim, and the verification queue has no effect on what they may do | **BLOCKED** (your decision) |
| `ALLOWED_EMAIL_DOMAIN` | unset | consider `st.ug.edu.gh`. While unset, anyone can register with any address, and there is no email verification | **BLOCKED** (your decision) |
| `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `REGISTER_RATE_LIMIT_MAX` | defaults (1500 / 10 / 20) | defaults are sensible. See the shared-network note in section 8 | **PASS** |
| `PORT` | 3000 | whatever the host provides | **PASS** |
| `ADMIN_*` | present in `.env` | used only by `npm run create-admin`; do not set them on the host after creating the admin | **PASS** |

### `TRUST_PROXY`: the right value depends on what sits in front of the app

| Situation | Value |
| --- | --- |
| The app is reached directly, no proxy | `0`. **Set it explicitly:** in production the default is 1, which lets any client pick its own IP |
| One reverse proxy or platform router (Render, Railway, Heroku, Fly.io, nginx or Caddy on the same host) | `1` |
| A CDN or firewall in front of a platform router (for example Cloudflare in front of Render) | `2` |
| Never | `true`. It trusts every `X-Forwarded-For` entry. A start-up warning now flags it |

To check after deploying: make 11 failed sign-ins for one email from your own connection. You should get a 429 while a different connection still gets a 401.

### Frontend variables

| Variable | Result |
| --- | --- |
| `VITE_API_BASE_URL` | **PASS.** Leave it unset (calls `/api` on the same origin). Set it only for a split-origin deployment, and rebuild |
| `BACKEND_URL` | Development and `vite preview` only. It is **not** a production setting |
| Production build | **PASS.** `vite build` gives 369 kB of JavaScript (105 kB gzip) and 52 kB of CSS. `vite preview` is not a production server |

### Same origin or separate origins?

**Same origin is feasible and recommended.** The app is a static build that calls relative `/api` and `/uploads` paths, so any static host or web server with a rule forwarding `/api/*` (and `/uploads/*` for local storage) to Express works, with no CORS and a first-party cookie. This was exercised in the browser through Vite's proxy; a real reverse proxy was not tested. The Express server does not serve the frontend itself.

If the host forces separate origins, you need:

1. `VITE_API_BASE_URL=https://api.example.com/api` at build time.
2. `CLIENT_URL=https://app.example.com` on the API.
3. Both origins on HTTPS, because the cookie is `Secure; SameSite=None`.
4. **The two origins should be subdomains of one registered domain.** On unrelated domains, browsers increasingly block third-party cookies, which would break sign-in and the proof images the app shows in `<img>`. The CSRF header check and the CORS allow-list stay in force. This split-origin path has **not** been tested.

---

## 8. Performance and reliability

| Check | Result | Notes |
| --- | --- | --- |
| Unnecessary or repeated requests | **PASS** | Queries are cached for 30 s; claims, notifications and own listings refetch on each visit (so decisions made elsewhere show up); no refetch on window focus; searches are debounced; retries only on network or 5xx errors |
| Notification polling | **PASS** | one request a minute per signed-in tab (the admin screens add a health check a minute); React Query pauses polling in a hidden tab by default. Open claim screens poll every 30 s |
| Query invalidation | **PASS** | one helper invalidates items, claims, notifications, stats and admin after any change |
| Frontend bundle | **PASS** | one 105 kB (gzip) chunk; fine for this size |
| Large images and assets | **Note** | uploads up to 10 MB are served as sent: nothing resizes them for the local driver. Cloudinary can serve resized copies, which would speed up Browse noticeably. About 0.55 MB of unused sample images ship in `dist/` |
| Backend error handling | **PASS** | async errors reach one handler; failures in notifications and the audit log never undo the action that triggered them; failed uploads are cleaned up |
| Database queries | **Note (scale)** | search uses unanchored regular expressions, so it scans the collection and the text index is unused. Fine for a campus-sized dataset. `claims/mine`, `claims/received`, `items/mine`, `admin/verifications` and `GET /api/users` return everything without paging |
| Memory | **Risk (low)** | uploads are held in memory while checked: up to 5 files of 10 MB, 50 MB per request. Several simultaneous large uploads could exhaust a small (512 MB) host. Lowering the limit or using smaller plans' headroom is the mitigation |
| Shared networks | **Risk (low to medium)** | the whole-API limit is 1500 requests per IP per 15 minutes. A campus that shares one public address (NAT) could reach it with roughly 100 people online at once (each tab polls once a minute, plus page loads). Raise `RATE_LIMIT_MAX` or watch for 429s after launch |
| Health check | **Note** | `/api/health` answers `ok` even if MongoDB is down, so a platform health check would not notice a database outage. The admin "System operational" chip has the same blind spot |
| Shutdown | **Note** | there is no handler for the platform's stop signal, so in-flight requests are dropped on each deploy |
| Resource leaks | **BLOCKED** | memory was not measured and no soak test was run. By code review the only in-process state that grows is the rate-limit store, which expires with its window |

---

## 9. Regression testing

| Check | Result |
| --- | --- |
| Backend tests (Jest, in-memory MongoDB) | **PASS.** 77 of 77 (the original 67 plus 10 added in this audit) |
| Frontend unit tests | **PASS.** 29 of 29 |
| Browser end-to-end tests (real Chrome) | **PASS.** 28 of 28, run with `pnpm test:e2e` after the harness fix |
| TypeScript strict check | **PASS** |
| Production build | **PASS** |
| 1440 px, 820 px and 390 px in real Chrome against the production build, a real server and the real database | **PASS.** 14 screens at each of the three widths (42 visits: home, browse, item, sign-in, post, my claims, claim detail, review, notifications, profile, admin overview, verifications, claims, audit log): no horizontal overflow, no console errors, no failed requests, no stuck spinners. Six visits (my claims and admin claims, at each width) flagged one broken image each. The one inspected was the stored-URL problem in section 4 (a photo saved with another server's port), not a layout fault |
| Original Figma design intact | **PASS.** `index.css` has 185 insertions and 0 deletions against the Figma export; screenshots of the item page, the finder's review screen at 390 px and the admin overview at 820 px match the design language. No visual change was made |

---

## 10. Issues discovered

| # | Severity | Issue | Status |
| --- | --- | --- | --- |
| 1 | Medium | A trailing slash in `CLIENT_URL` silently broke CORS for split-origin deployments | **Fixed** (`a437985`) |
| 2 | Medium | Nothing stopped production from starting with a weak `JWT_SECRET`, with ephemeral local storage, or with no `SERVER_URL` (photo URLs saved as `localhost`) | **Fixed** (`a437985`) |
| 3 | Low | `pnpm test:e2e` failed on this machine: the in-memory MongoDB looked for its cache under `Frontend/` and tried to download 880 MB | **Fixed** (`9424039`) |
| 4 | Medium | `TRUST_PROXY=1` without a proxy in front lets clients evade every rate limit by forging `X-Forwarded-For`. In production the default is 1 | **Open, configuration**: set it to match the host (section 7). Start-up now warns when it is unset (section 14) |
| 5 | Low to medium | Logout does not revoke the token: a copied token works for up to 12 hours | **Fixed** (`331fb62`, section 14) |
| 6 | Low | The login response body contains the raw JWT | **Fixed** (`331fb62`); Postman and the tests read the cookie |
| 7 | Medium | Local storage: default driver on an ephemeral disk loses uploads; stored absolute photo URLs break if the host changes | **URLs fixed** (section 14). An ephemeral disk is still a **deployment choice**: use Cloudinary or a persistent `UPLOAD_DIR` |
| 8 | Unknown | Real Cloudinary paths, notably private PDF download (`raw` asset with a `format`), have never run | **Open, BLOCKED** on credentials. Section 4 has the steps; `npm run check-cloudinary` automates them (section 14) |
| 9 | Decision | `REQUIRE_VERIFICATION` and `ALLOWED_EMAIL_DOMAIN` are unset, so any address can register and unverified users can post and claim | **Open, needs your decision** |
| 10 | Low | One shared IP address could exhaust the 1500-per-15-minute API limit | **Open, monitor** |
| 11 | Low | Up to 50 MB of upload held in memory per request | **Open** |
| 12 | Info | `GET /api/users` and `PATCH /api/users/:id/status` are unused by the app but used by tests and Postman | **Kept** (section 6) |
| 13 | Info | `Footer.tsx` has an uncommitted `2025` to `2026` change | **Yours to commit or discard** |
| 14 | Info | 11 unused sample images ship in the build; Google Fonts is loaded from a third party | **Open, cosmetic** |

---

## 11. Fixes implemented

*(First round. The second round is in section 14.)*

Two commits, no history rewritten, nothing pushed. Your uncommitted `Footer.tsx` edit was not included in either.

- **`a437985` Backend: tolerate a trailing slash in `CLIENT_URL`, check production settings at start-up**
  - [Backend/app.js](../Backend/app.js): the `CLIENT_URL` origin is trimmed and its trailing slashes removed. An unset value still allows no origin.
  - [Backend/config/checkEnv.js](../Backend/config/checkEnv.js) (new), called from [Backend/index.js](../Backend/index.js). In production only: a `JWT_SECRET` under 32 characters stops the server; warnings for local storage without `UPLOAD_DIR`, local storage without `SERVER_URL`, `TRUST_PROXY=true`, and a missing `CLIENT_URL`. Development and tests are unaffected.
  - [Backend/tests/config.test.js](../Backend/tests/config.test.js) (new): 10 tests. The trailing-slash test was shown to fail without the fix.
- **`9424039` e2e: find the cached in-memory MongoDB when started through pnpm**: [Frontend/e2e/harness.ts](../Frontend/e2e/harness.ts) points `MONGOMS_DOWNLOAD_DIR` at the copy the backend tests use. Test code only.

Each fix was followed by the full backend suite (77 of 77), the frontend unit tests, the type check, and all 28 e2e tests.

Not changed on purpose: items 4 to 11 above, because each needs credentials, a hosting decision or a schema change.

---

## 12. Outstanding risks

1. **Cloudinary is unverified**, and PDF handling is the most likely place for a surprise. If the host has an ephemeral disk, this blocks launch until step 2 of section 4 passes.
2. **A wrong `TRUST_PROXY` silently disables brute-force protection** (too high) or makes everyone share one limit (too low).
3. **Open registration**: with no email domain restriction and no email verification, anyone can create accounts (20 per address per hour). Combined with `REQUIRE_VERIFICATION=false`, an anonymous registrant can post and claim immediately.
4. **Tokens outlive logout** for up to 12 hours.
5. **Split-origin hosting is untested** and may fail in browsers that block cross-site cookies.
6. **No monitoring**: a database outage is not reflected by `/api/health`, and there is no graceful shutdown.
7. **Search and several lists do not scale** beyond a campus-sized dataset without indexes or paging.
8. **Not covered by this audit:** load and soak testing, MongoDB failover, backups and restore, and Cloudinary quotas and cost.

---

## 13. Deployment readiness verdict

# READY AFTER MINOR FIXES

**Why.** Everything that could be verified without credentials or a hosting decision passed, on a real database and in a real browser. The authorization model, CSRF defence, rate limits, upload validation, private-file protection and persistence all held. No critical or high-severity defect was found, and the code defects that were found are fixed and tested. The label is not "ready" outright because three things stand between this branch and a safe launch, and none of them is a code rewrite:

1. **Run the Cloudinary test** (section 4) with a development account. Do not launch on an ephemeral host until it passes.
2. **Set the production environment** from the table in section 7: `NODE_ENV=production`, a fresh `JWT_SECRET`, `STORAGE_DRIVER=cloudinary` with `CLOUDINARY_URL`, the right `TRUST_PROXY` for the host, and `CLIENT_URL` only if the origins are split.
3. **Decide** on `REQUIRE_VERIFICATION` and `ALLOWED_EMAIL_DOMAIN`.

### Actions that need your attention

- [ ] Choose the hosting provider (this settles `TRUST_PROXY`, same or separate origin, and the frontend's security headers).
- [ ] Provide a development Cloudinary account and run the section 4 test, or tell me and I will run it.
- [ ] Decide `REQUIRE_VERIFICATION` and `ALLOWED_EMAIL_DOMAIN`.
- [ ] Decide whether logout must revoke sessions (issue 5), and whether to drop the token from the login response (issue 6).
- [ ] Commit or discard the `Footer.tsx` year change.
- [ ] Review and approve before any push, merge or deployment. None has been done.

---

## 14. Follow-up: outstanding issues addressed

Same branch, three further commits, nothing pushed, no history rewritten, and the real `findit` database was not touched. Your uncommitted `Footer.tsx` edit is still uncommitted and was never staged.

### Verified fixes

| Item | What changed | Evidence |
| --- | --- | --- |
| **Logout revokes the session** (issue 5), `331fb62` | Each token carries a unique `jti`. Signing out stores it in `revokedtokens` (TTL index, expires with the token). `authMiddleware` rejects revoked tokens and tokens without a `jti` with `401`. | 9 new tests: a copied Bearer or cookie token is refused after logout; another session of the same user keeps working; a second logout is `401`; the entry's expiry equals the token's; the TTL and unique indexes exist; CSRF is still required. Turning the revocation lookup off made 4 of them fail. |
| **No token in the login response** (issue 6), `331fb62` | The body is `{ message, user }`. The httpOnly cookie is the session; the frontend never read the token. The e2e harness and Postman collection now read it from `Set-Cookie`. | Auth test asserts no `token` in the body; all 28 e2e tests sign in through the browser flow. |
| **Photo URLs independent of host and port** (issue 7), `3a4f7c7` | Local photos are stored as `/uploads/items/<id>.<ext>`, `SERVER_URL` is no longer used, legacy absolute values can still be deleted. The frontend resolves paths through `fileUrl()` / `photoUrl()`: unchanged for same-origin, API origin for split-origin, Cloudinary URLs untouched. | Backend: a request made with a different `Host` header still returns `/uploads/...` paths that are served; storage tests for relative paths, legacy removal and refusal of traversal or foreign URLs. Frontend: 4 new tests for same-origin, split-origin and Cloudinary resolution. |
| **TRUST_PROXY no longer silent** (issue 4, partly), same commit | Production start-up warns when it is unset; `.env.example` explains 0, 1, 2 and why never `true`. | 11 config tests. The value itself still depends on the host. |
| **Cloudinary driver brought in line with Cloudinary's documented behaviour**, `efd24ba` | PDFs are uploaded as `raw` files with a `.pdf` public id, and signed downloads of raw files pass no `format`. | 11 tests with a mocked SDK. **This proves what we send, not what Cloudinary accepts.** |

### Test results after the changes

| Suite | Result |
| --- | --- |
| Backend (Jest, in-memory MongoDB) | **102 of 102** (86 before the storage work, +11 Cloudinary, +5 storage and config) |
| Frontend unit | **33 of 33** |
| TypeScript (`tsc --noEmit`, strict) | clean |
| Production build (`vite build`) | succeeds |
| End to end (real Chrome, real backend on an in-memory database) | **28 of 28** |

Not re-run: the live MongoDB Atlas pass and the real-browser width sweep from the first audit. The changes touch storage addresses, one middleware and the login response, all covered by the suites above, but the live runs were not repeated.

### Not verified: needs something from you

| Item | Why it is not verified | What is needed |
| --- | --- | --- |
| **Real Cloudinary** (issue 8) | No `CLOUDINARY_URL` exists in this environment, and production credentials must not be used. Upload, signed download (image and PDF), unsigned-access refusal and delete have **never run against Cloudinary**. | A development account. Put `CLOUDINARY_URL` in the git-ignored `Backend/.env` (or export it for one run) and run `cd Backend && npm run check-cloudinary -- --i-confirm-this-is-a-development-account`. The script refuses production, never prints the key or secret, cleans up what it creates and exits non-zero on any failure. Tested here without credentials (exits with instructions), with a fake key (fails with a scrubbed message) and in production mode (refuses). |
| **`TRUST_PROXY` value and origin layout** (issue 4) | The host is unknown and was not guessed. | Choose the host, then use the table and the check in [INTEGRATION.md](INTEGRATION.md#hosting). Same-origin requirements and split-origin requirements are both written there; split-origin has never been exercised. |
| **`REQUIRE_VERIFICATION`, `ALLOWED_EMAIL_DOMAIN`** (issue 9) | Product decisions; both left unset and unchanged. | Your call; the implications and a recommendation are in [INTEGRATION.md](INTEGRATION.md#decisions-for-the-project-owner). |

### Things to know before deploying this version

- Everyone is signed out once: tokens issued before `331fb62` carry no `jti` and are rejected.
- The `revokedtokens` collection and its TTL index are created automatically on first use.
- Photos saved earlier with an absolute `http://localhost:...` address still carry that host. They are not rewritten. [INTEGRATION.md](INTEGRATION.md#photo-and-file-addresses) has a query to find them.
- Postman's Login script now reads the token from the `Set-Cookie` header.

### Updated verdict

# NOT YET READY TO DEPLOY: three items remain unverified or undecided

The code defects the audit found are fixed and tested, and the full local test run is green. That is not the same as ready to deploy. The following is still open, and none of it can be closed from this repository alone:

1. **Cloudinary is unverified.** If the host's disk is ephemeral (most are), this is a launch blocker until `npm run check-cloudinary` passes against a development account, and the raw-PDF handling is the most likely place for a surprise.
2. **The hosting provider is unknown**, so `TRUST_PROXY`, same versus split origin and `CLIENT_URL` are unset. A wrong `TRUST_PROXY` silently disables the brute-force limits.
3. **`REQUIRE_VERIFICATION` and `ALLOWED_EMAIL_DOMAIN` are undecided**, so as configured today anyone with any email address can register, post and claim.

The first audit's "READY AFTER MINOR FIXES" (section 13) is replaced by this verdict; the reasoning there still stands, and what it called minor fixes has narrowed to these three.
