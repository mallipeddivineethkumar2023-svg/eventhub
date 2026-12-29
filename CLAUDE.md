# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
EventHub is a full-stack event ticket booking platform built for QA training. Users browse events, book tickets, manage bookings, and create events. Each user operates in an isolated sandbox.

- **Frontend** (`frontend/`, port 3000): Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, React Query v5
- **Backend** (`backend/`, port 3001): Express.js, Prisma 5, MySQL 8+, JWT auth (7-day expiry)
- **Tests** (`tests/`): Playwright E2E, Chromium only. There are no unit or API tests.

## Commands
Run from the repo root unless noted.

```bash
npm install && npm run setup   # Root deps (Playwright), then backend + frontend deps
npx playwright install chromium # Browser for the tests (not part of setup)
npm run db:push                # Push schema to the DB, no migration files (non-interactive)
npm run migrate                # prisma migrate dev (interactive, creates a migration)
npm run seed                   # Upsert test users + static events; DELETES all user-created events
npm run dev                    # Start frontend + backend concurrently
npm run build                  # Production build of the frontend

npm run test                   # All Playwright tests
npm run test:ui                # Playwright UI mode
npx playwright test tests/<file>.spec.js --reporter=line   # Single file
npx playwright test -g "TC-001" --reporter=line            # Single test by title
docker compose run --rm --build tests  # Run tests in the Playwright container
```

Checks CI runs on PRs:
```bash
cd frontend && npx tsc --noEmit && npm run build
cd backend && npx prisma validate && npx prisma format   # fails if format changes schema.prisma
```

The test image copies `tests/` and `playwright.config.ts` at build time, so without `--build` it runs stale specs. Its base image tag in `Dockerfile` must match the installed `@playwright/test` version.

`frontend/tsconfig.tsbuildinfo` is tracked in git, so type checks and builds can leave it modified; don't commit that change.

`npm run lint` is not usable as is: there is no ESLint config, so `next lint` opens an interactive setup prompt.

Setup needs `backend/.env` and `frontend/.env.local`; copy the `.example` files. `NEXT_PUBLIC_API_URL` must include the `/api` suffix. Swagger UI is at `http://localhost:3001/api/docs`, generated from the `@swagger` JSDoc in `backend/src/routes/`; update it when changing endpoints.

## Tests Run Against Production
`playwright.config.ts` sets `baseURL` to `https://eventhub.rahulshettyacademy.com`, and specs use relative URLs. Local code changes are therefore **not** exercised by `npm run test`. To test local changes, change it to `http://localhost:3000` and run `npm run dev` first (there is no `webServer` config).

Every test clears all bookings of the account it logs in with. Set `E2E_EMAIL` and `E2E_PASSWORD` (env vars locally, repo secrets in CI) to a dedicated registered account; otherwise tests use the shared default account and concurrent runs can interfere with each other.

## Backend Architecture
Routes → Controllers → Services → Repositories → Prisma. `app.js` wires the Express app; `server.js` connects the DB and listens.

- Services throw the domain errors in `src/utils/errors.js`; `middleware/errorHandler.js` maps them (and Prisma error codes) to HTTP statuses. It checks `instanceof`, not `statusCode`, so a new error class needs a branch there.
- Responses are `{ success, data, pagination? }`, or `{ success: false, error }` on failure. Auth endpoints return `token`/`user` at the top level instead of in `data`.
- All event and booking routes require a JWT, including reads.
- `PUT /api/events/:id` reuses the create validator, so it needs the full body. Changing `totalSeats` there does not update `availableSeats`.
- Event lookups are scoped to static + own events, so another user's event returns 404. For bookings, viewing another user's returns 403 but cancelling it returns 404.
- Bad login credentials and duplicate registration both return 400 (`ValidationError`), not 401/409.

**Seat availability is computed per user.** The `availableSeats` column is not decremented by a normal booking. `eventService` subtracts the requesting user's own booked quantity on every read, so users never affect each other's seats, and cancelling (which deletes the booking row) restores them. This applies to static and user-created events alike. The one exception: when a user at the booking limit has bookings only for the event being booked, `bookingService.createBooking` permanently decrements the column. README text describing atomic decrement/restore is outdated.

## Frontend Architecture
- Provider order (`lib/providers.jsx`): Auth → React Query → Toast. `AuthGuard` redirects everything except `/login` and `/register` when logged out.
- The JWT lives in `localStorage` under `eventhub_token`. The Axios client attaches it, unwraps `response.data`, and redirects to `/login` on any 401.
- Pages fetch through the React Query hooks in `lib/hooks/`; mutations invalidate the `events` and `bookings` list keys. Detail queries use separate `['event', id]` / `['booking', id]` keys, which booking mutations do not invalidate.

**Duplicate API clients in `lib/api/`.** `client.js` (Axios, with auth) and `client.ts` (fetch, no auth) share an import path. Next.js resolves `.js` first, so `client.js` is what runs, while TypeScript type-checks against `client.ts`. Put behaviour changes in `client.js` and keep exports in sync in both. Hooks use `eventsApi.js`/`bookingsApi.js`; `bookings.ts` is used only for `clearAll` on the bookings page, and its `cancel` calls a PATCH route that does not exist.

## Key Business Rules
- Max 6 user-created events and 9 bookings per user; at the limit, the oldest is deleted (FIFO). Booking pruning prefers a booking for a different event.
- Booking ref is `<first char of event title, uppercase>-<6 alphanumerics>` (not `EVT-XXXXXX` as the README and Swagger say)
- Refund eligibility: 1 ticket = eligible, >1 ticket = not eligible (client-side only)
- Quantity is 1-10 tickets per booking
- Viewing another user's booking shows "Access Denied"
- Static (seeded) events are visible to everyone and immutable

## Testing Conventions
- Test files go in `tests/` as `<feature-name>.spec.js`
- Locator priority: data-testid > role > label/placeholder > ID > CSS class
- No `page.waitForTimeout()`; use `expect().toBeVisible()`
- Tests must be self-contained (login → action → assert), with step comments
- Default test account: `rahulshetty1@gmail.com` / `Magiclife1!`
- `docs/test-scenarios.md` and `docs/test-strategy.md` hold the existing scenarios and pyramid-layer assignments

## Skills (`.claude/skills/`)
User-invoked:
- `/generate-tests <feature>`: write and validate Playwright tests
- `/review-tests <file>`: review test code quality
- `/create-scenarios <area>`: create test scenario documents
- `/test-strategy <scenarios>`: assign tests to pyramid layers

Reference, to consult when writing or reviewing tests: `playwright-best-practices` and `eventhub-domain` (API reference, business rules, UI selectors, user flows).

Parts of `eventhub-domain` are outdated; trust the code over it. Known errors: it lists 10 seeded events (`backend/prisma/seed.js` has 3, with different names), 401/409 for auth failures (actually 400), and a seat formula that differs for static events.

## CI and Deployment
- **Deploying to production is manual**: start `deploy.yml` from the GitHub Actions tab (it runs the `ci.yml` checks first). Pushing to `main` does not deploy.
- Deployment does not run migrations. CI's schema-drift check fails until the production DB matches `schema.prisma`, so a schema change needs `npx prisma migrate deploy` run manually on the server before merging.
- `playwright.yml` runs the full suite on push to `main` and uploads the HTML report as an artifact. A failing test fails the run, but it does not block `deploy.yml`, which runs separately.

## Code Style
- Backend: CommonJS JavaScript with JSDoc
- Frontend: TypeScript for pages and hooks, Tailwind utility classes; many components are `.jsx`
- Tests: JavaScript with the Playwright test runner
