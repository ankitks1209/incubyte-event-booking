# AGENTS.md — Incubyte Project Engineering Rules

## Read first
Read the original assessment, PROJECT_CONTEXT.md and IMPLEMENTATION_PLAN.md before changing code. The assessment overrides this guidance. Check existing repository state (`git status`, branch, recent commits) and preserve user edits. No reuse of earlier assessment repositories or copied developer code. Create a genuinely fresh repository only after receipt of this assessment.

## Working mode
Start with M1 planning/environment checks. Do not automatically proceed into feature implementation from this handoff. Present the environment findings and next small feature plan; get user's approval to start implementation. Once approved, execute one small milestone at a time, explaining Django concepts and trade-offs. Never claim a command was run or test passed without evidence. Ask before destructive actions, publishing, deployment, or material scope changes. Frontend implementation/design is deferred until backend gate; do not omit it from final delivery.

## TDD and Git (mandatory)
1. Define one observable behaviour and acceptance case.
2. Write the failing test first; run it and verify it fails for the expected missing behavior, not a broken environment.
3. Commit RED with a descriptive message and actual AI co-author(s) if assisted.
4. Implement minimal functionality; rerun targeted test and relevant regression tests; commit GREEN.
5. Refactor only when useful, keep tests green, commit separately. Do not fabricate refactors.
6. Record test commands/results and learning notes; update project context.
Preserve real RED commits in submission history (no squash/rebase that erases evidence). Infrastructure-only commits need not pretend to be RED. Never manufacture test failures or backdate commits. Final head must pass full test suite. CI may correctly fail on RED commits; do not weaken CI to hide them.

Every commit using AI (including planning, tests, debugging, boilerplate, documentation) must include a trailer for each actual tool used, with the required blank-line separation. Example commit message:

    test: reject invalid booking quantities [RED]

    Used ChatGPT to identify boundary cases.


    Co-authored-by: ChatGPT <AI@users.noreply.github.com>

Use actual tool names, e.g. Codex if Codex assisted. Do not claim assistance from tools not used. Preserve every original AI session in prompts/ or public share links, including planning. Do not summarize, edit, or convert exported history; only permitted redactions (credentials, personal info, local file paths). If export/storage unavailable, paste complete session with tool name. Keep My AI Usage README section honest and detailed.

## Engineering standards
- Django-native patterns; small focused functions, meaningful names, readable code, SOLID where helpful. Explain why each abstraction/dependency exists. Use ORM and migrations; no manual schema drift.
- PostgreSQL for persistent storage and concurrency tests. Never run destructive tests against live or development data. Use isolated test DB, real independent connections for lock tests, bounded waits/timeouts, and deterministic assertions.
- Strict validation of integer quantities (reject booleans, fractional values and invalid JSON types according to documented contract); enforce permission and ownership server-side. Never accept client-calculated totals or privilege flags.
- Decimal monetary values, timezone-aware times, unique normalized event codes and database constraints. Use event-first lock ordering for inventory changes and booking cancellation; validate state under transaction; no partial mutations on error.
- No hardcoded secrets or admin passwords. Ignore .env, local DB artifacts, caches, virtualenvs, node_modules, sensitive reports. Provide .env.example with placeholders. No logging passwords/tokens.
- No unnecessary dependencies, services, elaborate UI or bonus work before core requirements. Do not change approved stack silently.
- Never make a public repo, upload the assessment PDF, or deploy without explicit permission. Audit original AI history for allowed sensitive-data redactions before publication; preserve all other content.

## Milestone reporting
For each milestone report: what changed; why; what Django concepts were learned; RED/GREEN/REFACTOR evidence; actual test results; commit IDs if available; risks/open decisions; next action. Update PROJECT_CONTEXT.md. If blocked, state blocker and smallest safe next step. Do not mark milestones complete until acceptance criteria pass.
