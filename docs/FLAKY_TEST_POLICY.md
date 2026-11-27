# Flaky Test Policy

**Goal:** a red build means a real problem. Flaky tests are tracked openly, fixed quickly, and never hidden by retries.

## 1. Definitions
| Term | Meaning |
|---|---|
| **Flaky** | A test that fails and then passes on retry in the same commit (reported as `flaky` by Playwright), or fails intermittently with no code change. |
| **Quarantined** | A confirmed-flaky test tagged `@quarantine`, excluded from PR and nightly gates, still run in the non-blocking nightly quarantine job. |
| **Owner** | A named person or team (`@handle`) accountable for fixing the test. |

## 2. Retries are a detector, not a fix
- `retries = 1` **in CI only**. Local runs use 0 retries.
- Do not raise retries, add per-test retries, or add `waitForTimeout` sleeps to make a test pass.
- Every pass-on-retry is recorded by `reporters/flaky-reporter.ts`, shown in the job summary, saved as a `flaky-results` artifact, and (nightly) opens a `[flaky]` GitHub issue.
- Traces, screenshots and videos are kept for every failed attempt (`retain-on-failure`).

## 3. Lifecycle & SLAs
| Step | Who | SLA |
|---|---|---|
| **Detect** (flaky report / `[flaky]` issue created) | Automation | Same run |
| **Triage**: assign owner, label `flaky`, check trace, decide quarantine vs. quick fix | Team owning the test (CODEOWNERS); QA lead if unclear | **1 business day** |
| **Quarantine** if it flaked 2 or more times in 7 days, or blocks PRs: add `@quarantine` tag **and** an entry in `flaky/quarantine.json` in the same PR | Owner | **2 business days** from triage |
| **Fix and de-quarantine** | Owner | **14 calendar days** from quarantine |
| **Escalate**: nightly SLA audit fails, team lead is pinged, test is first item in next planning | Team lead | Day 14 |
| **Delete** the test if still unfixed (or rewrite at a lower test level) | Team lead | **Day 30**; no test lives in quarantine indefinitely |

A real product bug found while triaging is filed as a bug and the test stays *un*-quarantined.

## 4. How to quarantine
1. Tag the test: `test('name', { tag: ['@quarantine'] }, ...)`.
2. Add the entry to `flaky/quarantine.json`: `file`, `title`, `owner`, `issue`, `quarantinedOn` (YYYY-MM-DD), `slaDays` (default 14), `reason`.
3. `npm run policy:check` must pass (also enforced in the PR workflow).

Enforced automatically: tag and registry must match, owner/issue/date required, **cap of 10 quarantined tests** (`MAX_QUARANTINED`), and the nightly run fails when any SLA is breached.

## 5. Exiting quarantine
- Root cause fixed and described in the PR (race, shared data, selector, environment, etc.).
- Passes **20 consecutive** runs in the nightly quarantine job, or `--repeat-each=20` with zero failures.
- Remove the tag **and** the registry entry in one PR; close the issue.

## 6. Preventing flakiness (review checklist)
- Use web-first assertions (`expect(locator)...`), never fixed sleeps.
- Tests are independent: own data, no ordering dependence.
- Stable locators (role/test-id), no brittle CSS chains.
- Mock or control third-party and time-dependent calls.
- Reproduce before fixing: `npx playwright test <file> --repeat-each=20 --retries=0`.

## 7. Roles
- **Test owner**: triage, fix, update registry.
- **Team lead**: owns SLA escalation, decides delete vs. fix.
- **QA / platform**: maintains reporter, workflows and this policy; reviews flaky trend monthly.

## 8. Metrics (reviewed monthly)
Flaky rate (flaky tests / total), number quarantined, median time-to-fix, SLA breaches, retry-pass rate in CI. Targets: flaky rate under 1%, quarantine at most 10 tests, 0 SLA breaches.
