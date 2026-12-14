# Building and publishing the demo page

## Inputs

- `.demo/<slug>/after/manifest.json` — tests, statuses, videos, screenshots
  (from `scripts/collect-results.mjs`).
- `.demo/<slug>/before/*.png` and `.demo/<slug>/after-shots/*.png` — the comparison.
- Title, summary, ACs, base/head SHAs from preflight.

## Assemble

Don't fill in `assets/report-template.html` by hand. Write `.demo/<slug>/page.json` (title,
summary, meta with `base → head`, ACs in their original wording, captured states with a note
per side, footer, spec files; the format is documented at the top of
`scripts/build-report.mjs`) and run:

```bash
node <skill-dir>/scripts/build-report.mjs .demo/<slug>
```

It takes the template's styles, puts the four sections in order (walkthrough first, one card
per AC test, before/after pairs, AC table with statuses taken from the test results), checks
that every referenced file exists, writes `index.html`, and prints the `{ as, path }` list to
publish. Write `page.json` in the project's/client's language (`"lang": "nl"` gives Dutch
labels). ACs without a browser test get `"status": "unproven"` or `"missing"` and a `note`
with the evidence; issues the run surfaced outside the ACs go in `noticed`.

## Size

- Keep individual videos small: MP4 at CRF 28, 1280×720, is typically 0.5–3 MB per
  test. Re-encode with a higher CRF or lower resolution if one exceeds ~10 MB.
- Screenshots: PNG is fine; convert large full-page ones to JPEG/WebP (quality 80) if the
  total gets over ~20 MB.

## Publish

- If the environment can publish HTML pages/artifacts, publish `index.html` with the
  media files as supporting files (relative paths as above), then give the user the link.
  If the publishing tool only accepts files from a particular location, stage a
  copy-on-write clone (`cp -cR`) of the page and media there and delete that copy right
  after publishing, together with `.demo/<slug>/`.
  Follow that environment's page conventions (title, theme tokens, dark mode).
- Otherwise leave `.demo/<slug>/index.html` in place and tell the user to open it; offer
  to zip the folder for sharing.

## Clean up

Videos and screenshots take real disk space, so remove them as soon as they are no longer
needed:

1. **Only after a successful publish** (the page and its media now live in the published
   artifact), delete the whole run folder: stop any dev servers still running for the
   demo, remove the base worktree (`git worktree remove --force .demo/<slug>/base-src`,
   then `git worktree prune`), and `rm -rf .demo/<slug>`. Remove `.demo/` itself when it
   is empty.
2. If publishing failed or isn't available, the local folder *is* the deliverable: keep
   `.demo/<slug>/` but still delete everything the page doesn't reference
   (`test-results/`, `report.json`, `base-src/`, raw WebM files that were converted to MP4),
   and tell the user the folder can be removed once they've shared it.
3. Confirm with `git status` that nothing from the run is tracked or left untracked
   outside `.demo/`, and report how much space was freed (`du -sh` before deleting).

Never delete anything outside `.demo/<slug>/`, and never the committed demo specs or config.

## Final message to the user

Short: link/path, the AC summary line, that the local media was cleaned up (and how much), anything **Failing** or **Not implemented**, and
what was changed in their repo (Playwright added? new spec files? `.gitignore`).
