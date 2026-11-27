# Playwright CI Kit (Playwright + Allure + HTML report)

## What you get
| Requirement | Where |
|---|---|
| CI on every PR | `.github/workflows/pr.yml` (chromium, quarantined tests excluded) |
| Nightly full regression | `.github/workflows/nightly.yml` (chromium/firefox/webkit x 2 shards, merged reports) |
| Retries = 1 only in CI | `playwright.config.ts` -> `retries: isCI ? 1 : 0` |
| Flaky tracked, not hidden | `reporters/flaky-reporter.ts`, `scripts/aggregate-flaky.mjs` (job summary, artifact, auto `[flaky]` issues nightly) |
| Artifacts | HTML report, Allure report/results, traces + screenshots + video on failure |
| Flaky-test policy | `docs/FLAKY_TEST_POLICY.md`, enforced by `scripts/check-quarantine.mjs` + `flaky/quarantine.json` |

## Quick start
```bash
npm install
npx playwright install
npm test                 # no retries locally
npm run report:html      # open Playwright HTML report
npm run report:allure    # build + open Allure report (needs Java 8+)
npm run policy:check     # validate quarantine registry
```

## Viewing traces
Download the `traces-and-failure-artifacts` artifact (or open the HTML report) and run:
`npx playwright show-trace path/to/trace.zip`

## Notes
- Set `BASE_URL` to point at your app. The sample tests hit playwright.dev, so replace them.
- Replace `@your-github-handle` and the issue URL in `flaky/quarantine.json`.
- Allure trend history and GitHub Pages publishing are not included; add a Pages deploy step after the Allure generate step if you want a hosted link.
- Branch protection: mark `e2e` and `quarantine-policy` as required checks on PRs.
