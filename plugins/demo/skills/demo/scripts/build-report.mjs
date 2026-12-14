#!/usr/bin/env node
// Builds <demo-dir>/index.html from <demo-dir>/page.json + <demo-dir>/after/manifest.json, using the
// styles of assets/report-template.html, so the template never has to be read or filled in by hand.
// Prints the file list for publishing (JSON array of { as, path }) and nothing else on success.
//
// Usage: node build-report.mjs <demo-dir>
//
// page.json:
// {
//   "lang": "en" | "nl",                       // page language and built-in labels (default en)
//   "title": "Feature name", "eyebrow": "ABC-123", "summary": "One line on what changed.",
//   "meta": ["branch x", "abc123 → def456", "2026-12-14"],
//   "search": "2-4 sentences for <meta name=claude:search>",   // optional
//   "acs": [ { "id": "AC1", "text": "original wording",
//              "status": "unproven" | "missing",              // only when no test proves it
//              "note": "evidence/explanation for unproven, missing or failing" } ],
//   "acNote": "optional line under the AC table (e.g. where the ACs came from)",
//   "states": [ { "id": "file name without .png", "name": "Screen", "before": "note", "after": "note" } ],
//   "noticed": ["issue outside the criteria", ...],          // optional
//   "footer": "How this was tested (backend, data, environment).", "specFiles": ["e2e-demo/x.spec.ts"]
// }
// An AC's status comes from its tests in the manifest (all passed → proven, any other → failing);
// "status" in page.json is only used for ACs without a test.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(process.argv[2] ?? '.');
const page = JSON.parse(readFileSync(join(dir, 'page.json'), 'utf8'));
const manifestPath = join(dir, 'after', 'manifest.json');
const tests = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).tests : [];
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'report-template.html'), 'utf8');

const L = {
  en: { demo: 'Demo', demoH: 'What it looks like', walk: 'Full walkthrough', ba: 'Before / After', before: 'Before', after: 'After',
    compared: (b, a) => `${b} compared with ${a}`, crit: 'Acceptance criteria', ac: 'AC', criterion: 'Criterion', status: 'Status',
    evidence: 'Evidence', video: 'Video and screenshots', noticed: 'Noticed outside the criteria',
    st: { proven: 'Proven', unproven: 'Implemented, not proven', failing: 'Failing', missing: 'Not implemented' },
    summary: (c, n) => `${c.proven} of ${n} acceptance criteria proven` + extra(c, { unproven: 'implemented without browser proof', failing: 'failing', missing: 'not implemented' }) + '.' },
  nl: { demo: 'Demo', demoH: 'Zo ziet het eruit', walk: 'Volledige doorloop', ba: 'Voor / na', before: 'Voor', after: 'Na',
    compared: (b, a) => `${b} vergeleken met ${a}`, crit: 'Acceptatiecriteria', ac: 'AC', criterion: 'Criterium', status: 'Status',
    evidence: 'Bewijs', video: "Video en schermafbeeldingen", noticed: 'Opgemerkt buiten de criteria',
    st: { proven: 'Bewezen', unproven: 'Gebouwd, niet bewezen', failing: 'Faalt', missing: 'Niet gebouwd' },
    summary: (c, n) => `${c.proven} van ${n} acceptatiecriteria bewezen` + extra(c, { unproven: 'gebouwd zonder bewijs in de browser', failing: 'faalt', missing: 'niet gebouwd' }) + '.' },
};
function extra(c, words) {
  return Object.entries(words).filter(([k]) => c[k]).map(([k, w]) => `, ${c[k]} ${w}`).join('');
}
const t = L[page.lang] ?? L.en;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const cls = { proven: 's-proven', unproven: 's-unproven', failing: 's-failing', missing: 's-missing' };
const badge = (s) => `<span class="badge ${cls[s]}">${t.st[s]}</span>`;

const byAc = (id) => tests.filter((x) => x.ac && (x.ac === id || x.ac.replace(/[a-z]$/i, '') === id));
const acs = page.acs.map((a) => {
  const own = byAc(a.id.toUpperCase());
  const status = own.length ? (own.every((x) => x.status === 'passed') ? 'proven' : 'failing') : (a.status ?? 'missing');
  return { ...a, own, status };
});
const counts = acs.reduce((m, a) => ({ ...m, [a.status]: (m[a.status] ?? 0) + 1 }), { proven: 0 });
const summary = t.summary(counts, acs.length);

const card = (x, anchor, heading, status) => `<article class="demo-card" id="${anchor}"><header><h3>${heading}</h3>${status ? badge(status) : ''}</header>
${x.video ? `<video controls muted playsinline preload="metadata" src="after/${x.video}"></video>` : ''}
${x.screenshots.length ? `<div class="strip">${x.screenshots.map((s) => `<figure class="shot"><img src="after/${s.file}" alt="${esc(s.label)}" loading="lazy"><figcaption>${esc(s.label)}</figcaption></figure>`).join('')}</div>` : ''}
${x.status !== 'passed' && x.error ? `<pre class="error">${esc(x.error)}</pre>` : ''}</article>`;

const walkthrough = tests.filter((x) => !x.ac).map((x) => card(x, 'walkthrough', esc(t.walk))).join('\n');
const cards = acs.flatMap((a) => a.own.map((x) => card(x, x.ac.toLowerCase(),
  `<span class="mono">${esc(x.ac)}</span> · ${esc(x.title.replace(/^AC\d+[a-z]?\s*[—–-]\s*/i, ''))}`, x.status === 'passed' ? 'proven' : 'failing'))).join('\n');

const states = page.states ?? [];
const pairs = states.map((s) => `<div class="pair"><h3>${esc(s.name)}</h3><div class="pair-grid">
<figure class="shot"><span class="label">${t.before}</span><img src="before/${s.id}.png" alt="${esc(s.name)}, ${t.before}" loading="lazy"><figcaption>${esc(s.before)}</figcaption></figure>
<figure class="shot"><span class="label">${t.after}</span><img src="after-shots/${s.id}.png" alt="${esc(s.name)}, ${t.after}" loading="lazy"><figcaption>${esc(s.after)}</figcaption></figure></div></div>`).join('\n');
const [baseSha, headSha] = (page.meta ?? []).find((m) => m.includes('→'))?.split('→').map((x) => x.trim()) ?? ['base', 'head'];

const rows = acs.map((a) => {
  const ev = a.own.length
    ? `<a href="#${a.own[0].ac.toLowerCase()}">${t.video}</a><br><span class="mono muted">${a.own.map((x) => esc(x.file)).join('<br>')}</span>${a.note ? `<br>${esc(a.note)}` : ''}`
    : esc(a.note ?? '');
  return `<tr><td class="ac">${esc(a.id)}</td><td>${esc(a.text)}</td><td>${badge(a.status)}</td><td>${ev}</td></tr>`;
}).join('\n');

const body = `<main class="page">
<header class="title"><span class="eyebrow">${esc(t.demo)}${page.eyebrow ? ` · ${esc(page.eyebrow)}` : ''}</span><h1>${esc(page.title)}</h1>
<p>${esc(page.summary)} <strong>${esc(summary)}</strong></p>
<div class="meta">${(page.meta ?? []).map((m) => `<span>${esc(m)}</span>`).join('')}</div></header>
<section id="demo"><div class="section-head"><span class="eyebrow">${t.demo}</span><h2>${t.demoH}</h2></div>
${walkthrough}
${cards}</section>
${states.length ? `<section id="before-after"><div class="section-head"><span class="eyebrow">${t.ba}</span><h2>${esc(t.compared(baseSha, headSha))}</h2></div><div class="compare">${pairs}</div></section>` : ''}
<section id="acceptance-criteria"><div class="section-head"><span class="eyebrow">${t.crit}</span><h2>${esc(summary)}</h2></div>
<div class="table-wrap"><table><thead><tr><th>${t.ac}</th><th>${t.criterion}</th><th>${t.status}</th><th>${t.evidence}</th></tr></thead><tbody>
${rows}</tbody></table></div>
${page.acNote ? `<p class="muted">${esc(page.acNote)}</p>` : ''}
${page.noticed?.length ? `<h3>${t.noticed}</h3><ul>${page.noticed.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</section>
<footer><p>${esc(page.footer ?? '')}</p><p class="mono">${(page.specFiles ?? []).map(esc).join(' · ')}</p></footer>
</main>`;

const head = template.slice(0, template.indexOf('<main class="page">'))
  .replace(/<title>.*?<\/title>/, `<title>${esc(page.title)}</title>${page.search ? `\n<meta name="claude:search" content="${esc(page.search)}">` : ''}`)
  .replace(/<!--[\s\S]*?-->/, '');
writeFileSync(join(dir, 'index.html'),
  `<!DOCTYPE html>\n<html lang="${page.lang ?? 'en'}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${head}</head>\n<body>\n${body}\n</body>\n</html>\n`);

// Every referenced file must exist; the list below is exactly what the page uses.
const refs = [...new Set([...body.matchAll(/src="([^"]+)"/g)].map((m) => m[1]))];
const missing = refs.filter((r) => !existsSync(join(dir, r)));
if (missing.length) {
  console.error(`Missing media:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(JSON.stringify([{ as: 'index.html', path: join(dir, 'index.html') }, ...refs.map((r) => ({ as: r, path: join(dir, r) }))]));
