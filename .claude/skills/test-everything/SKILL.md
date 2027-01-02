---
name: test-everything
description: Use when asked to test the site, run all tests, check before going live, or retest after a fix - one command, in the stages plan, test, fix, retest, report
---

# Test everything

```bash
npm run test:all               # everything, about 6 minutes
npm run test:all -- --quick    # no browser, under a minute
npm run test:all -- --failed   # after a fix: only what failed last time
```

It starts its own temporary database, API, website and admin panel, and stops them afterwards.
Never point any of its scripts at the live site: they make accounts, purchases and refunds.

Work in stages, like a waterfall. Finish one before the next.

1. **Plan.** What changed, and what could it break? For a new form, price, role or status, pick
   the cases with the `black-box-test-design` skill and add them to
   `apps/api/tests/blackbox.test.js` or `scripts/browser-check.mjs`.
2. **Test.** Run `npm run test:all`. Read `test-report/report.md`, then the log of each failed
   step and the pictures in `test-report/pictures`.
3. **Fix.** Use `systematic-debugging`: find the cause first. Is the site wrong, or is the check
   out of date because the design changed on purpose? Change a check only in the second case.
   For a real bug, first write a test that fails (`test-driven-development`).
   Never skip or weaken a test to get a pass.
4. **Retest.** `npm run test:all -- --failed` until it passes, then everything once more,
   because a fix can break something else.
5. **Report.** Say what passed, what failed, what was "unsteady" (failed, then passed) and what
   is listed under "Not tested for real". Follow `verification-before-completion`.

| Kind of testing | Where |
| --- | --- |
| Black box, limits, wrong input, roles | `apps/api/tests/blackbox.test.js` |
| API, database, payments, security, regression | `apps/api/tests/` |
| Whole journeys on phone and computer | `scripts/browser-check.mjs` |
| Empty site, API down | `scripts/quiet-site-check.mjs` |
| Accessibility, dead links, speed, load | `scripts/quality-check.mjs` |
| Secret keys | `scripts/check-secrets.mjs` |

In a cloud session MongoDB's own download site is blocked. Install `mongodb` from conda-forge and
set `MONGOMS_SYSTEM_BINARY` to its `mongod`, with `MONGOMS_SYSTEM_BINARY_VERSION_CHECK=false`.
