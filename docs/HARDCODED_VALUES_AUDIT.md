# Hardcoded values audit

**Branch:** `integration/frontend-backend` · **Date:** 2026-12-17 · **Starting point:** `57c1096`

Nothing was pushed, merged or deployed. The real `findit` database was not touched: every test ran
against an in-memory MongoDB, and the start-up checks described in section 7 stop before they
connect. No secret value appears in this report or in any committed file.

**Follow-up (second pass, same branch):** the remaining issues listed in section 8 were
addressed; section 9 records what was decided and what is still unverified. Your `Footer.tsx`
edit (`© 2025` to `© 2026`) was replaced by the current year, as you asked, in its own commit.

## 1. Summary

The earlier phases had already removed the mock data: the frontend shows real listings, claims,
notifications, profile and admin figures, and there is no hardcoded URL, host, user, email,
statistic or currency in `Frontend/src` or `Backend`. What this audit found was subtler, and it is
mostly **business rules written down twice**, once in the backend and once in the frontend, with
nothing to keep them equal:

- the item categories (3 copies), claim statuses (3), item statuses (2), and which claim statuses
  are "open" or "disputable" (2: the server decides, the frontend guessed the same list);
- upload limits (size, count, accepted types, the labels "JPG, PNG or WebP"): 3 copies, including
  the text "10 MB" in a message and in a hint;
- every field length (title 120, description 2000, location 200, password 8 to 72, phone pattern,
  note lengths): the forms repeated the validators, and two of them had drifted;
- the role names (`"admin"`, `"user"`) in about 20 places, and the same ownership test written five
  different ways;
- poll intervals and the search pause as bare numbers in six files;
- an environment variable typo (`RATE_LIMIT_MAX=abc`) silently turned the limit back to its default.

The fix is one source for each kind of value, not a pile of new environment variables. Section 4
explains why each value went where it did.

**Tests after the first pass:** backend 110 of 110 (was 102), frontend unit 38 of 38 (was 33), type
check clean, production build succeeds, end to end 28 of 28 in real Chrome.
**After the second pass (section 9):** backend 118, frontend unit 46, end to end 37, type check
clean, build succeeds.

## 2. How values were classified

| Kind | Where it lives now | Example |
| --- | --- | --- |
| **Environment-specific** (differs per deployment) | environment variables, read only through `Backend/config/settings.js`, documented in `Backend/.env.example` | `SESSION_TTL_HOURS`, `ALLOWED_EMAIL_DOMAIN`, `CAMPUS_LOCATIONS`, rate limits |
| **Application-wide rule** (same everywhere, changing it changes the product) | `Backend/config/constants.js`, **served to the frontend** by `GET /api/config` | categories, statuses, field and upload limits |
| **Database-managed** | unchanged: users, items, claims, notifications, audit entries, counters | everything a person creates |
| **Dynamic runtime data** | unchanged: computed from the database per request | public and admin statistics, the 7-day chart |
| **Legitimate fixed value** | stays in code, section 5 | brand name, status literals in state-machine code |

## 3. Issues found and what was done

Commits: `4d34a23` backend constants and settings · `bbb2889` `/api/config` and start-up checks ·
`d5e0366` frontend timing, roles and formats · `387d0d4` frontend reads the backend's rules ·
`e0ebaca` environment files · `6d94e78` claim history flag.

### Duplicated business rules (the main finding)

| # | Original location | Problem | Change |
| --- | --- | --- | --- |
| 1 | Categories: `Backend/models/item.js`, `Frontend/src/types/api.ts` (`CATEGORIES`), `pages/Home.tsx` (again, with icons) | Adding a category meant three edits; a missed one made a category that the API accepted but the form did not offer, or the reverse | One list in `constants.js`. The frontend takes it from `/api/config`. Icons stay a presentation choice in `lib/categories.ts`, with a default icon, so a new category appears without a frontend change |
| 2 | Claim statuses: `models/claim.js`, `types/api.ts`, `ClaimsDashboard` | Same | `/api/config.claimStatuses` |
| 3 | Item statuses: `models/item.js`, `controllers/items.js` (`PUBLIC_STATUSES`), `validators`, `AdminListPage` (`ITEM_STATUSES`) | Same | `constants.js`; the admin filter reads `/api/config.itemStatuses` |
| 4 | "Open" and "disputable" claim statuses: `services/claimService.js`, `models/claim.js`, `Frontend/lib/claims.ts` (`UNDECIDED`, `DISPUTABLE`), and the admin dashboard summing `Pending + Under Review` | The server enforces the rule, the UI guessed the same list to decide which buttons to show. Changing the rule would have shown buttons the API then refuses | `/api/config.claimRules`. The dashboard counts use it too |
| 5 | Upload rules: `middleware/upload.js` (10 MB, 5 files, type labels), `middleware/errorHandler.js` ("10 MB"), `validators` (`MAX_PHOTOS`), `models/item.js` (`<= 5`), `Frontend/lib/uploads.ts`, `UploadBox` ("Up to 10 MB each", default 5) | 3 to 4 copies of each number and label | `constants.UPLOADS`. The frontend builds its checks, hints and messages from `/api/config.uploads`. The verification upload's "exactly 1 file" also comes from there |
| 6 | Field limits: validators, models, and `maxLength={…}` in about 20 frontend inputs (title 120, description 2000, location 200, answer 100, password 8 to 72, phone `{6,19}`, notes 500 and 1000) | Two had **drifted**: the review note was capped at 500 in the form but 1000 by the API; the claim form capped details at 1500 plus notes at 400 against a single 2000 limit, unrelated to it | `constants.LIMITS`, used by the models and validators, sent to the forms. The phone rule is one string used both as the server's regex and the browser's `pattern`. The claim form now derives the details limit from the API's, minus the notes box |
| 7 | Roles: `"admin"` and `"user"` as bare strings in about 20 places; ownership and "party to a claim" written as `String(a) === String(b)` in five styles | A role rename or a new role meant a search for strings; easy to miss one check | Backend: `constants.ROLES`, `utils/permissions.js` (`isAdmin`, `sameId`), and `requireRole(ROLES.ADMIN)`. Frontend: `lib/roles.ts` (`isAdmin`). Authorization is unchanged and still decided by the backend on every request |
| 8 | Claim-history notes hidden by wording: `lib/claims.ts` `BORING_NOTES = ["Claim submitted", "The finder is reviewing your claim"]` | The frontend matched English sentences the backend happened to write. Rewording one would make it appear on every timeline | `automatic: true` on each history entry, decided where the note is written (`CLAIM_SYSTEM_NOTES`) |
| 9 | Page sizes: `Browse.tsx` sent `limit: 12`, `Notifications.tsx` sent `limit: 20`; both just repeated the backend defaults. `DisputeReview` sent `limit: 100`, the backend maximum | Changing the backend default would not change the page; lowering the maximum would break the disputes queue with a 400 | Browse and Notifications use the server's default. The disputes queue reads the maximum from `/api/config.pagination.adminMax`. Screen-layout counts (4 items on the home page, 3 in admin previews) stay |
| 10 | Dashboard wording: "Last 7 days", "this week" typed in `AdminDashboard.tsx`; the backend's `7` written three times in `controllers/admin.js` | The numbers and the labels could disagree | One `ACTIVITY_DAYS` constant; the stats response carries `windowDays` and the labels use it. The existing `last7Days` key was kept so nothing that reads it breaks |
| 11 | Suggested campus locations: a list of ten University of Ghana places in `Browse.tsx` | Campus-specific data in a component | Moved to the backend as a default, overridable per deployment with `CAMPUS_LOCATIONS`, served by `/api/config`. See section 4, "Decisions" |
| 12 | Sample email `name@st.ug.edu.gh` in `Login.tsx` and `Register.tsx` | Duplicated the university's domain, which the backend already knows as `ALLOWED_EMAIL_DOMAIN` | The placeholder is built from it (`name@university.edu` if registration is open to any domain) |

### Settings and configuration

| # | Original location | Problem | Change |
| --- | --- | --- | --- |
| 13 | `process.env` read in about 15 places with different parsing (`Number(x) \|\| default`, `=== "true"`, `.trim()` here and not there) | **Silent fallback.** `RATE_LIMIT_MAX=abc` or `=0` quietly became 1500; `REQUIRE_VERIFICATION=TRUE` or `yes` quietly meant "off", which is the security-relevant way to get it wrong | `Backend/config/settings.js` is the one reader. A number or true/false setting that cannot be read stops start-up with a message naming the variable. `checkEnv` reports these in every environment, not only production |
| 14 | `TOKEN_TTL_HOURS = 12` in `controllers/auth.js` | The sign-in length could not be changed without a deploy of code | `SESSION_TTL_HOURS` (default 12). The cookie and the token use the same value |
| 15 | `ALLOWED_EMAIL_DOMAIN` | `@st.ug.edu.gh` (with the `@`) produced `@@st.ug.edu.gh` and rejected everyone | Leading `@` ignored, value lower-cased |
| 16 | Production start-up | Open registration and unverified posting were the silent defaults | Production now warns when `ALLOWED_EMAIL_DOMAIN` or `REQUIRE_VERIFICATION` was never set (an explicit `false` counts as a decision), and when `MONGODB_URI` points at this machine |
| 17 | `.gitignore` | A `.env` placed in the repository root was not ignored | Root `.gitignore` now ignores `.env` and `.env.*` except `*.example` |
| 18 | `Frontend/.env.example`, `vite-env.d.ts` | `PORT`, `BACKEND_URL` and what is build-time were not explained; `VITE_API_BASE_URL` was untyped | Documented and typed |
| 19 | `bcrypt` cost `10` written in 4 files; `60 * 1000` clock skew in 3; `15 * MINUTE` and "try again in 15 minutes" typed separately; reference prefixes and start numbers (`24001`, `10001`) inline in the models | Same value, several copies | Named once in `constants.js` and `app.js` |
| 20 | CSRF error text "didn't come from the FindIt UG app" | Product name in a security message | Generic wording |

### Frontend timings, locales and formats

| # | Original location | Problem | Change |
| --- | --- | --- | --- |
| 21 | `400` ms search pause in `Browse.tsx` **and** `useDebounced.ts`; `60_000` in 3 files; `30_000` in 3 | Bare numbers repeated | `lib/timing.ts` |
| 22 | `DAY` defined in 3 files (`format.ts`, `ClaimsDashboard`, `86_400_000` in `Browse`) | Same | `DAY_MS` exported from `format.ts` |
| 23 | `toLocaleString("en-US")` helper `n()` copied into three admin pages; `"en-GB"` and `"en-US"` scattered through `format.ts` and `admin.ts` | The date/time/number conventions were implicit | Named once in `lib/format.ts` (`DATE_LOCALE`, `TIME_LOCALE`, `NUMBER_LOCALE`, `formatNumber`). The mix itself (day-month-year with 12-hour times) was kept: it is the existing look |

## 4. Decisions: what is configurable, and why not more

- **Categories stay in code, not the database.** They are an enum in the item schema and the
  frontend filters on them. Making them database-managed would add a collection, an admin screen,
  a migration and a rule for what happens to items in a deleted category. Nothing in the project
  asks for that. They are now defined once and served, so adding one is a one-line backend change
  that needs no frontend change.
- **Limits are not environment variables.** A deployment that allows 200-character titles has a
  different product, not a different environment. They are constants, reviewed and tested, and the
  frontend is told them. Only the things that genuinely differ per deployment are variables.
- **Campus locations** are the one borderline case. They are reference data for a specific campus,
  so a default list lives in the backend and `CAMPUS_LOCATIONS` replaces it. A fully dynamic
  alternative would be to suggest the most-used locations from real listings, but with an empty
  database there would be nothing to suggest. Say if you would prefer that.
- **The frontend does not render until `/api/config` has loaded.** This is what guarantees it never
  shows a stale or invented list. The cost is that a backend that is down shows one error screen
  with "Try again" instead of a half-working page, and **the backend must be deployed before the
  frontend** that depends on it.
- **TypeScript unions (`ItemStatus`, `ClaimStatus`, `Role`) were kept.** Code that branches on a
  status needs the compiler's checking, and a type cannot be fetched at run time. The runtime
  *lists* (what to show in a dropdown, which statuses are open) come from the server; the unions
  only name the states the code handles.

## 5. Values intentionally kept

| Value | Where | Why it stays |
| --- | --- | --- |
| Product and institution names: "FindIt UG", "University of Ghana", "Verified UG students" (about 30 strings) | pages, `Logo`, `Footer`, `site.json` | Brand identity, not configuration. Putting it behind a variable would not make the app multi-campus, since the copy, the hero image and the location list would all need to change too |
| `© 2026` in `Footer.tsx` | your uncommitted edit | Left exactly as you changed it. A copyright year is a start year, so a fixed value is defensible, but if you want it to follow the calendar, `new Date().getFullYear()` is the one-line change |
| Item and claim status literals inside the state-machine code (`"active"` to `"claimed"` to `"returned"`; `"Pending"` to `"Under Review"`...) | `claimService.js`, `controllers/items.js` | These are the lifecycle itself. The code *is* the specification; naming each one gains nothing |
| Reference prefixes and start numbers (`FND-`, `LST-`, `CLM-`, 24001, 10001) | `constants.REFS` | Already issued references must never change. Now in one place |
| The notification link scheme (`/claims/CLM-…`, `/my-items`) and the frontend regex that reads it | `lib/notifications.ts` | A contract between the two sides that is stored in the database. Changing it needs a data migration |
| Notification titles/icons by type; audit action labels | `lib/notifications.ts`, `lib/admin.ts` | Presentation. Unknown types and actions fall back to a readable default |
| UTC calendar days for the daily chart; dates picked in a form stored as UTC midnight | `controllers/admin.js`, `lib/format.ts` | One consistent definition of "day" on both sides. Times are shown in the viewer's own zone. There is no currency anywhere in the app |
| 7-day activity window | `constants.ACTIVITY_DAYS` | A design choice for the chart, now one constant. Not an environment setting |
| bcrypt cost 10, body limit 100 kB, 15-minute rate-limit window, signed Cloudinary link lifetime (5 min), Cloudinary root folder `findit` | `constants.js`, `app.js`, `cloudinary.js` | Tuned, security-related or tied to files that already exist (the folder name is part of every stored Cloudinary key) |
| Screen-layout counts (4 listings on the home page, 3 in admin previews, `limit: 1` count queries) | pages | Layout, not rules |
| `X-Requested-With: findit-web` header | `api/client.ts` | The backend only checks that the header exists (CSRF defence) |
| Vite defaults: port 8443, `BACKEND_URL` `http://localhost:3000`; `FIGMA_*` and the plugins in `vite.config.ts` | `vite.config.ts` | Developer-machine defaults, overridable, and Figma tooling. Not used by a production build |
| Demo data and the demo password default `password123` | `scripts/seed.js` | A development fixture; the script refuses to run with `NODE_ENV=production` |
| Postman `baseUrl` `http://localhost:3000/api` | `Backend/docs/…postman_collection.json` | A collection variable, meant to be edited |
| "System states" page and its sample text | `pages/Systems.tsx` | A development-only catalogue, not reachable in a production build |

## 6. What changed for users and operators

Most changes are invisible. These are not:

- **Start-up is stricter.** An unreadable `PORT`, `SESSION_TTL_HOURS`, rate-limit variable or
  `REQUIRE_VERIFICATION` now stops the server with a message. A value that used to be ignored
  (`REQUIRE_VERIFICATION=TRUE`) now works, and `yes` is an error rather than "off".
- **Two form limits changed to match the API:** the claim review note allows 1000 characters (was
  500 in the form), and the claim details box allows 1581 (was 1500) before the notes box's 400.
  Both stay inside the API's own limit.
- **New, additive API surface:** `GET /api/config`, `windowDays` on `/admin/stats`, `automatic` on
  claim history entries. Nothing was removed or renamed.
- **New environment variables:** `SESSION_TTL_HOURS`, `CAMPUS_LOCATIONS`. Both optional.

## 7. Tests performed

| Check | Result |
| --- | --- |
| Backend (Jest, in-memory MongoDB) | **110 of 110** (102 before). New tests cover `/api/config` (content, no secrets, registration options, location override, session length), unreadable settings, the new production warnings and the `automatic` flag |
| Frontend unit (`node --test`) | **38 of 38** (33 before). New tests: server-supplied size limit, notes fitting the API limit, role helper, category icon fallback, number formatting |
| TypeScript (`tsc --noEmit`, strict) | clean |
| Production build (`vite build`) | succeeds |
| End to end (real Chrome, real backend on an in-memory database) | **28 of 28**, including sign-in, posting with photos, claims, review, disputes, verification and every admin screen, all now reading `/api/config` |
| Start-up behaviour, run by hand | `PORT=eighty` stops with `PORT must be a whole number…`; a production start with a short `JWT_SECRET` and nothing decided prints the three warnings and the error, and exits; a missing `MONGODB_URI` is named. Each exits before any database connection is attempted |
| Search for the original patterns afterwards | No `localhost`, ports, role strings, `maxLength={number}`, category or status lists, `86_400_000`, or bare locale strings remain in application code outside the files listed in section 5. What the search still finds is comments and examples |

**Not tested in the first pass:** the real Atlas database (deliberately), real Cloudinary (still no
credentials), and the screen shown when `/api/config` fails to load. The last one is now covered;
see section 9.

## 8. Remaining issues after the first pass (status in section 9)

1. **Placeholder controls from the design are still in the interface.** I did not remove them
   because you asked me not to delete features, but they are not real:
   - Profile: "Change photo" (disabled), and four disabled "Notification preferences" switches, three of them shown as switched on (`defaultChecked={i < 3}`) although nothing is stored;
   - the post form: two disabled "private notes" fields ("Not available yet: the system doesn't store private notes").

   Each says "not available" when hovered or read, but the pre-ticked switches in particular look like real settings. Decide whether to build them or remove them.
2. **`Backend/.env` still has `SERVER_URL`.** Nothing reads it any more (photo addresses became
   relative). I did not edit your `.env`. Delete the line when convenient.
3. **Registration is open and verification optional** unless you set `ALLOWED_EMAIL_DOMAIN` and
   `REQUIRE_VERIFICATION`. This was already an open decision; production now warns about it at
   start-up so it cannot be forgotten.
4. **Deploy order:** backend first. A new frontend against an old backend shows the retry screen,
   because `/api/config` does not exist there.
5. **`site.json` sets `robots: { index: false }`** (Figma Make tooling), so the built site tells
   search engines not to index it. Intended for a prototype; decide before launch.
6. **From the earlier audit and unchanged:** real Cloudinary is unverified (`npm run check-cloudinary`),
   `TRUST_PROXY` and the hosting provider are undecided, 11 unused sample images ship in the build, and Google Fonts
   is loaded from a third party. See [PRE_DEPLOYMENT_AUDIT.md](PRE_DEPLOYMENT_AUDIT.md).
7. **Footer:** the year, and "Built for the University of Ghana community.", were not touched, to
   keep your uncommitted edit intact (section 5).

## 9. Second pass: what was done about those issues

Status of each item in section 8:

| # | Item | Status |
| --- | --- | --- |
| 1 | Placeholder controls | **Resolved: made visibly unavailable.** Nothing removed, nothing invented |
| 2 | `SERVER_URL` in `Backend/.env` | **Resolved:** unnecessary, removed from the local file |
| 3 | Open registration, optional verification | **Still your decision** (now also explained on the verification screen) |
| 4 | Deploy order | **Unchanged:** backend first. Now verified to fail cleanly, see below |
| 5 | `robots: { index: false }` | **Unchanged**, decide before launch |
| 6 | Cloudinary, hosting, unused images, Google Fonts | **Unchanged and unverified**, see "Still unverified" |
| 7 | Footer year | **Resolved:** `new Date().getFullYear()` |

### Placeholder controls: does the backend support them?

I checked the models and controllers rather than assuming.

| Control | Backend support | Decision |
| --- | --- | --- |
| Profile photo ("Change photo") | None. The `User` model has no avatar field and `PATCH /api/users/me` accepts only name, phone and programme | Button stays, disabled, with "Not available yet" beside it |
| Notification preferences | None. There is no preference field and no endpoint. The server always creates in-app notifications for claims, disputes and listing events | The fake switches are gone. The three real notification kinds are labelled "Always on", which is true. "Platform announcements" has no backing feature and is labelled "Not available yet". The note says choosing what you receive is not available |
| Private notes on a listing | None. The `Item` model has no such field | Both fields stay disabled with the placeholder "Not available yet" and a plain explanation |

The old design showed three of the four switches pre-ticked although nothing was stored, which
looked like working settings. That was the misleading part, so it is what changed. No backend
feature was invented and no control was deleted. If you later want any of them, each needs a model
field, an endpoint and a validator first (profile photos also depend on the unverified Cloudinary
setup).

### `Backend/.env` and `SERVER_URL`

`SERVER_URL` is not needed. Evidence: no source file, script, test, Postman collection or frontend
file reads it at HEAD; the last reader was removed in `3a4f7c7` when photo addresses became relative;
the stored value pointed at localhost. I deleted only that one line from the local, git-ignored
`.env`. No other line was changed and no value was printed. The remaining keys are `MONGODB_URI`,
`JWT_SECRET`, `PORT`, `CLIENT_URL`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. `.env` is still
git-ignored. `.env.example` was already accurate. A new test now proves it in both directions: every
variable the code reads is documented, and nothing is documented that the code does not read. (If a
hosting platform sets its own `SERVER_URL`, it is harmless.)

### `/api/config` review and failure behaviour

Findings, all checked in real Chrome against a real backend:

| Situation | What the user sees |
| --- | --- |
| Config returns 500 | "Something went wrong on our side. Please try again." with **Try again**; recovers when the server does. No server text leaks |
| Server unreachable (connection refused) | "Can't reach the server" with Try again |
| Server (or a host's catch-all page) answers 200 with HTML | "The server sent an unexpected response" |
| Config is missing fields (a different backend version) | "The server's settings are incomplete." The app used to render a blank page here; `isCompleteConfig` now guards it |

The error and loading states were also stretched across the whole page; they are now centred in the
existing card style. In each case no half-working app is shown.

### Frontend and backend consistency

A new backend test (`tests/contract.test.js`, 8 tests) checks what `/api/config` *says* against what
the API *enforces*: the maximum item field length is accepted and one more is refused (with the
field named); every advertised category is accepted and an unknown one refused; password minimum
and maximum; the phone pattern; photo count and file size limits; and that the open and disputable
statuses are real claim statuses. A frontend test (`tests/contract.test.ts`) loads the backend's
`constants.js` and checks the frontend's own tables against it: roles, every item type and status
has wording, every claim status has a timeline label, every notification type has its own title and
icon, and notification links use the claim reference prefix. I confirmed these fail when drift is
injected, then removed the injection. `NOTIFICATION_TYPES` moved from the notification model into
`config/constants.js` so there is one list.

### Remaining duplicated rules

Fixed: the "Posted items" status filter (it kept its own list) and the admin list's item type
filter now come from `/api/config`.

Deliberately kept, because they are presentation rather than rules, or have no shared source on
the backend to check against:

- verification-status labels in the admin users and verifications screens;
- the dispute outcome options;
- dashboard stat groupings (Approved + Returned, Rejected);
- the Found / Lost tab order on the post form;
- `lib/admin.ts` audit groups and action labels. The audit action strings are not in
  `constants.js`, so a contract test is not possible until they are;
- the `CLM-\d+` pattern used to link claim references in notification text.

### Other things noticed (not changed)

- The footer "Support" entries (About, Help Centre, Privacy) have no handlers. They are dead
  controls from the design, outside the list you gave me.
- The verification screen served `account.requireVerification` but never used it. Its intro now
  says whether verification is required or optional, matching the server.

### Tests after the second pass

| Check | Result |
| --- | --- |
| Backend (Jest, in-memory MongoDB) | **118 of 118** (110 before) |
| Frontend unit | **46 of 46** (38 before) |
| TypeScript | clean |
| Production build | succeeds |
| End to end (real Chrome) | **37 of 37** (28 before; 9 new: config-driven forms, config failure and recovery, unavailable controls, footer year) |

### Still unverified

These were not exercised in this work and remain deployment blockers or open decisions:

1. **Cloudinary.** There are no Cloudinary credentials in `.env` and the tests use local storage or a
   mock. Run `npm run check-cloudinary -- --i-confirm-this-is-a-development-account` with a
   development account before relying on it.
2. **Real database connectivity.** Every test here used an in-memory MongoDB, and the by-hand
   start-up checks exit before connecting. The earlier pre-deployment audit did connect to Atlas;
   nothing in this pass re-checked it, and the production database was not touched.
3. **Hosting configuration.** Provider, `TRUST_PROXY`, same-origin versus split-origin
   deployment and `CLIENT_URL` are undecided. The split-origin setup has never been run.
4. **Policy decisions:** `ALLOWED_EMAIL_DOMAIN` and `REQUIRE_VERIFICATION`.
5. **Deploy order:** backend before frontend.
6. **Launch housekeeping:** the `robots` noindex setting, 11 unused sample images, Google Fonts from
   a third party.
