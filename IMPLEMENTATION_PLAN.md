# Implementation Plan v1.0 — Backend first

Deadline 2026-12-13 22:00 IST, with an internal target of 19:00 IST. The milestone estimates are from the original plan. See the checklist below and [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for current status.

## M1 — Environment and foundation (2h estimate)
Read assessment/context/agent rules. On local Mac, check `pwd`, `git --version`, `python3 --version`, `which python3`, `node --version`, `npm --version`, `psql --version`, and PostgreSQL connectivity without exposing secrets. Check existing directory/repo status; never initialize inside an existing unrelated repo. Verify Django 5.2 LTS-compatible Python and compatible DRF/Simple JWT/pytest-django/psycopg versions; choose exact pins, local venv and PostgreSQL dev/test DB strategy. Check test user can create isolated test DB or provision one safely. Fresh repository after assessment receipt, add guidance and ignores, scaffold backend only, configure Django/DRF/pytest/PostgreSQL. Configure custom user before initial auth migrations. No frontend scaffold yet. First commit(s) must disclose AI assistance. Gate: clean startup, migrations, test runner smoke check, documented environment, no secrets, verified fresh Git history. Obtain approval before feature coding.

## M2 — Accounts/authentication (3h)
Learn projects/apps, settings, model/migration lifecycle, serializers, API views, permissions. Decide registration/login contract, unique normalized email and username strategy, password validation, token lifetimes/claims. RED/GREEN slices: custom user integrity; registration hashes password and forbids admin escalation; duplicate/invalid input; login and invalid credentials; protected API permission smoke tests, invalid/expired tokens. Admin creation management command and staff check. Gate: auth tests pass and ordinary users cannot gain staff rights; actual API examples documented. Do not require admin credentials in source.

## M3 — Events/search/inventory (4h)
Learn ORM querysets, constraints, serializer validation, views and permissions. Finalize request/response schema, code normalization, category policy, date/price ranges, admin view of historical events and event rescheduling policy. RED/GREEN slices: model integrity; create/admin access; list upcoming active events; search each filter + combined/range validation; update and duplicate codes; add-seats validation and atomic inventory changes; soft-delete behavior. Booking-dependent deletion restriction and races are tested in M4. Gate: all 6 event-management endpoints (create/list/search/update/delete/add-seats) tested with real DB, exact routes, permission coverage. Avoid premature pagination.

## M4 — Booking and cancellation engine (5h)
Learn atomic transactions, row-level locking, constraint vs business validation, rollback, deterministic concurrency tests. RED/GREEN slices: valid booking creates record and decrements seats; zero/negative/fractional/boolean/wrong-type quantity; sold out/insufficient inventory; past/exact-start/deleted event; price snapshot; own bookings only; cancellation restores inventory and preserves record; wrong owner/past/repeated cancellation; transaction failure rolls back both changes; concurrent last-seat booking; concurrent cancellation restores once; add-seats vs booking and delete vs booking (consistent event-first locks). Use actual PostgreSQL and separate DB connections, not SQLite/mock for concurrency. Freeze/inject time where useful. Gate: all 11 required endpoints tested; no overbooking or double restore; all backend tests pass; API contract available for frontend. Review code and teach user how locking works before moving forward.

## Backend checkpoint — required before frontend
Run full backend tests, migrations consistency check, Django system check, lint/format checks, coverage report, real API smoke checks and schema generation (if configured). Confirm exact frontend-facing JSON/error shapes, role indicators, date/money representation and authentication contract. Record actual results, not estimates. Resolve known critical failures. Present brief backend walkthrough and then plan frontend with user.

## M5 — Frontend (6h reserved; detailed design deferred)
Approved stack: React + Vite + HTML5/CSS3 + Tailwind; Vitest + React Testing Library, ESLint. At backend gate decide visual identity, navigation, page layouts, responsive behavior and auth session strategy. Mandatory flows: register/login, explore upcoming events, search/filter by all fields, book with quantity and disabled sold-out/started controls, My Bookings and eligible cancel, admin create/update/delete/add seats. Use real backend responses; show meaningful loading/error/empty/success states; accessibility and keyboard checks. Test core user interactions before feature code where practical. Gate: all mandatory flows work end-to-end and frontend tests pass. Do not replace React admin with Django Admin.

## M6 — Integration and quality audit (4h)
Full regression tests; real PostgreSQL concurrency; manual end-to-end customer/admin walkthrough, responsive/accessibility checks, ownership and privilege bypass attempts, invalid inputs, secrets review, production configuration check, migration/setup reproducibility. Coverage target ~90% backend business logic (goal, not official threshold); meaningful branch coverage over count. Generate real test report and screenshots. Fix critical defects before bonuses.

## M7 — CI/CD and optional deployment (2h)
GitHub Actions: PostgreSQL service, install pinned dependencies, migrations/checks/lint/test/coverage, frontend install/lint/test/build. Preserve genuine failing RED history; final branch must pass. Choose live deployment only if affordable and feasible, verify provider constraints, HTTPS/CORS/secrets/migrations; do not publish without user approval. Live deployment is optional. API docs/extra polish secondary to mandatory requirements.

## M8 — Documentation and submission (2h)
README: project explanation, backend/frontend setup with PostgreSQL and environment placeholders, admin setup, test instructions, screenshots, My AI Usage (tools, use, reflection). Include actual test report (commands, results, coverage, environment; note limitations), decision rationale, complete original AI sessions in prompts/ or permitted public links, and inspect all commits for required actual AI co-author trailers. Check fresh history, no secrets, all files committed, tests pass from clean setup. Submit public GitHub repo only with permission, or create `<full-name>.bundle` using `git bundle create <full-name>.bundle --all` and verify with `git bundle verify <full-name>.bundle` before upload. Assessment upload URL must be obtained from actual PDF/link; don't guess. Target 3h submission buffer. Do not claim submitted until confirmed.

## Acceptance checks
All 11 API routes; durable PostgreSQL; required React customer/admin flows; booking and cancellation rules; real concurrency/rollback tests; auth/security; meaningful RED/GREEN/REFACTOR history; fresh repo; actual test report; setup docs/screenshots; exact My AI Usage section; complete original AI session records; co-authorship on every assisted commit; no secrets; final repository or bundle verified. CI and live link are optional.

## M1 environment amendment — 2026-12-11

- Use Python 3.13.18 in the project .venv.
- Use Neon PostgreSQL instead of local PostgreSQL.
- No local PostgreSQL installation required.
- Use separate development and testing connections.
- Never allow tests to fall back to production
  or development databases.
- Verify actual PostgreSQL connectivity and version.
- Verify isolated test database creation permissions.
- Keep all credentials in ignored environment files.
- Continue backend-first implementation.
- Preserve mandatory TDD and AI co-authorship rules.


## M5 execution checklist — approved

- [x] Verify M4 history and branch ancestry. Build on a feature branch directly from `f4e6a77`. The M4 commits already follow `main`; final integration can fast-forward without squashing or rewriting history.
- [x] Add authenticated identity and JWT refresh endpoints through PostgreSQL-backed RED/GREEN tests.
- [x] Scaffold React/Vite/Tailwind, React Router and the local `/api` proxy. Test in-memory sessions and one coordinated refresh retry.
- [x] Verify registration, login, homepage and all search fields, including date and price ranges.
- [x] Verify ticket selection, booking confirmation, My Bookings and eligible cancellation. An ambiguous mutation failure requires checking current state before trying again.
- [x] Verify staff-only event creation, editing, deletion and seat increases.
- [x] Bundle and attribute the approved local hero photograph and fonts. Keep event facts sourced from the API.
- [x] Run frontend RED/GREEN and regression tests, production build, PostgreSQL backend and browser integration. Review 390, 768 and 1440 px, keyboard access, and Impeccable findings.
- [x] Record actual results, known limitations and Git evidence in README and project context. Stop before M6.


## M5.1 — Evently Landing Page and Brand Experience

- [x] Branch from the approved `bf88905` checkpoint and preserve existing history.
- [x] Verify the public root, protected discovery, and post-authentication destination through RED/GREEN tests.
- [x] Implement the locked landing and authentication references, including the five-ticket animation, photography, dark footer, and responsive and reduced-motion behavior.
- [x] Compare desktop and mobile renders with the reference, capture screenshots, and complete focused Impeccable and accessibility review.
- [x] Verify the final build, update acceptance evidence, and stop before M6.


## M5.2 — Product Experience and Organizer Journey

- [x] Preserve checkpoint `5b335a4` on a descendant feature branch.
- [x] Implement and test the guarded, repeatable local demo catalogue, then seed local development.
- [x] Refine discovery, real event details, quantity review, confirmation, and booking history.
- [x] Add organizer sign-in and customer/workspace navigation using the current JWT and staff checks.
- [x] Verify the full flows against PostgreSQL, run regression and build checks, and capture the responsive acceptance evidence.
- [x] M5.2 manual product acceptance at `c751480`.

## M6 execution checklist

- [x] Repeat backend and frontend regressions, including PostgreSQL concurrency, privilege and ownership checks, invalid inputs, and the frontend production build.
- [x] Repeat customer and organizer browser flows, check accessibility at 390, 768 and 1440 px, and record screenshots and coverage.
- [x] Reproduce setup in a clean macOS checkout, apply all migrations to an empty PostgreSQL database, and verify there is no migration drift.
- [x] Audit reachable Git history, development settings and release blockers. Record findings in the README and project context.
- [ ] Preserve and audit every original AI session and verify the final repository or bundle in M8. External submission, publication and deployment require separate approval.

## M7 execution checklist

- [x] Configure the Ubuntu GitHub Actions workflow around the private PostgreSQL test socket and existing test safeguards.
- [x] Run workflow lint and local equivalents, verify Linux-targeted dependency resolution, and document the pending native Linux run.
- [x] Verify the final two-role login, README setup, demo catalogue repeatability and private organizer provisioning.
- [x] Audit tracked paths and branch ancestry, and rehearse fast-forward integration in a disposable clone.
- [ ] Verify a hosted Actions run after an approved remote is available. Production deployment is optional and requires separate approval.
- [x] Stop before M8 until the organizer correction and submission preparation are approved.

## M8 handoff checklist

- [x] Verify the original assessment and fast-forward the approved application history into local `main`.
- [x] Check the frozen application, README, screenshots, setup instructions, test evidence and co-authorship.
- [x] Collect and review the six original-format local Codex sessions.
- [x] Verify public access to the two Work evidence links and record the review in the archive manifest.
- [ ] Obtain an accessible Incubyte Assessment Summary share or original export, and reconcile any other assessment AI sessions against the archive.
- [ ] Build and verify the submission bundle after the complete archive is committed. Submission requires separate approval.
