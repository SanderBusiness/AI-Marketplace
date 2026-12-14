---
name: demo
description: Build a demo report for the current change in an npm web project — write Playwright tests per acceptance criterion, record videos and screenshots, capture before/after screenshots against the base branch, and publish an HTML page with a title, the demos, the before/after comparison, and an acceptance-criteria checklist showing what is implemented and proven. Load this when the user asks for a demo, a demo page/artifact, a walkthrough video, before/after screenshots, or proof that acceptance criteria are met. Only for projects with a package.json.
---

Produces one demo page per change, with four sections in this order:

1. **Title** — what was built (ticket/branch name plus a one-line summary).
2. **Demo** — recorded Playwright videos and step screenshots of the new behaviour.
3. **Before / After** — the same screens on the base branch and on the current change.
4. **Acceptance criteria** — every AC with its status and the evidence that proves it.

All generated media stays inside the project in a git-ignored `.demo/` folder and is
deleted once the page is published; leftovers from earlier demos are cleared before each
new run. Everything shown must come from real runs. Never mark an AC as proven without a passing
test that asserts it, and never reuse or invent screenshots.

## Keep it cheap

A demo run is long; most of its cost is reading, not doing. Follow these by default:

- **Reuse an existing setup.** If the project already has `playwright.demo.config.ts` and
  `e2e-demo/demo-human.ts` (plus fixtures), skip `playwright-setup.md` and
  `realistic-video.md`: read one existing `e2e-demo/*.spec.ts` as the pattern and use the
  rules card below. Only load those references to set the project up the first time.
- **Never print assets.** Don't read `assets/report-template.html` or `assets/demo-human.ts`;
  the page comes from `scripts/build-report.mjs`, and the `Demo` API is in the rules card.
- **Keep command output short.** Pipe Playwright through `| tail -15`, builds to a log file
  you grep only on failure, and use the one-line summary `collect-results.mjs` prints
  instead of opening `manifest.json`.
- **Look at one image.** Check a single after-screenshot (or video frame) with Read, not
  every screenshot.
- **Publish from the printed list.** `build-report.mjs` prints the exact `{ as, path }`
  list for a publish-from-files tool; pass it on as is.

### Rules card (enough for a project that already has the setup)

- One test per AC, titled `AC1 — <wording>`; each ends in assertions that prove the AC,
  including completeness (compare with what the API returns, not only "every row matches").
- Every interaction through `Demo` (`await Demo.start(page)`, then `demo.open(url, caption)`
  once, `demo.click(locator, caption)`, `demo.type(locator, value, caption)`,
  `demo.press(key, caption)`, `demo.scrollTo(locator, caption)`, `demo.scrollBy(dy)`,
  `demo.moveTo(locator)`, `demo.caption(text)`). Never `locator.click()`/`fill()`/`goto()`
  after the first open. Captions in the project's language, present tense, short.
- 1–3 named screenshots per test: `await demo.withoutCaption(() => shot(page, info, 'label'))`.
- Status per AC: all its tests pass → proven; any fails → failing; no browser test
  possible → implemented, not proven (give file:line); no code → not implemented. Never
  soften an assertion to make it pass.
- Before/after: add states to `e2e-demo/capture.spec.ts`; run the base in a worktree under
  `.demo/<slug>/base-src` on another port, against the same backend.

## Workflow

1. **`references/preflight.md`** — verify this is an npm project (stop if there is no
   `package.json`), find the dev/start script and port, and collect the title and the
   acceptance criteria. Load first, always.
2. **`references/playwright-setup.md`** + **`references/realistic-video.md`** — only when
   the project has no demo setup yet (see "Keep it cheap"): install/configure Playwright
   without disturbing an existing e2e setup, copy `assets/demo-human.ts`, and write one
   spec per AC with human-looking video.
3. **`references/before-after.md`** — only if you haven't done a before/after in this
   project before; otherwise the rules card is enough.
4. **`references/acceptance-criteria.md`** — only when an AC is not plainly proven or
   failing (the rules card covers the common case).
5. **Build and publish** — write `.demo/<slug>/page.json` (format at the top of
   `scripts/build-report.mjs`; you don't need to read the rest), run
   `node <skill-dir>/scripts/build-report.mjs .demo/<slug>`, publish its printed file list,
   then clean up. `references/report.md` has the publish/cleanup details; load it only the
   first time.

`scripts/collect-results.mjs` turns the Playwright JSON report into a manifest of tests,
statuses, videos and screenshots (and converts videos to MP4 when `ffmpeg` exists), and
`scripts/build-report.mjs` turns that manifest plus `page.json` into the page, so the page is
built from test output rather than from memory.
