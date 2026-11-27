#!/usr/bin/env node
// Merges flaky-*.json files (one per shard) into a Markdown summary.
// Usage: node scripts/aggregate-flaky.mjs <dir> [--open-issues]
//  --open-issues : create a GitHub issue (label "flaky") for each non-quarantined
//                  flaky test that has no open issue yet. Needs `gh` + GH_TOKEN.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = process.argv[2] ?? 'flaky-results';
const openIssues = process.argv.includes('--open-issues');

const walk = (d) =>
  !fs.existsSync(d) ? [] : fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

const all = new Map();
for (const f of walk(dir).filter((f) => /flaky-.*\.json$/.test(f))) {
  const { flaky } = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const t of flaky) all.set(`${t.project}|${t.file}|${t.title}`, t);
}
const list = [...all.values()];

let md = `## Flaky tests (failed, then passed on retry)\n\n`;
if (!list.length) md += `None found.\n`;
else {
  md += `| Project | Test | First error | Quarantined |\n|---|---|---|---|\n`;
  for (const t of list) {
    md += `| ${t.project} | \`${t.file}\` › ${t.title} | ${t.firstError.replace(/\|/g, '\\|')} | ${t.quarantined ? 'yes' : '**no**'} |\n`;
  }
  md += `\nPolicy: see docs/FLAKY_TEST_POLICY.md - triage within 1 business day.\n`;
}
fs.writeFileSync('flaky-summary.md', md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
console.log(md);

if (openIssues && list.length) {
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
  try { gh('label', 'create', 'flaky', '--color', 'D93F0B', '--description', 'Flaky test', '--force'); } catch {}
  const seen = new Set();
  for (const t of list.filter((t) => !t.quarantined)) {
    const title = `[flaky] ${t.file} › ${t.title}`;
    if (seen.has(title)) continue;
    seen.add(title);
    const existing = JSON.parse(gh('issue', 'list', '--label', 'flaky', '--state', 'open',
      '--search', `"${title}" in:title`, '--json', 'title'));
    if (existing.some((i) => i.title === title)) continue;
    const run = `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
    gh('issue', 'create', '--title', title, '--label', 'flaky', '--body',
      `Detected flaky (failed, passed on retry) in [CI run](${run}).\n\n` +
      `**Project:** ${t.project}\n**First error:** \`${t.firstError}\`\n\n` +
      `Triage SLA: 1 business day. Assign an owner. See docs/FLAKY_TEST_POLICY.md.`);
    console.log(`Opened issue: ${title}`);
  }
}
