#!/usr/bin/env node
// Enforces the flaky-test policy mechanically.
//  - every @quarantine tag in tests/ has a registry entry (and vice versa)
//  - every entry has owner, issue, quarantinedOn, slaDays
//  - SLA overdue => warning (PR) or failure (--strict-sla, used nightly)
import fs from 'node:fs';
import path from 'node:path';

const strict = process.argv.includes('--strict-sla');
const registry = JSON.parse(fs.readFileSync('flaky/quarantine.json', 'utf8'));
const entries = registry.entries ?? [];
const errors = [];
const warnings = [];

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

const tagged = {};
for (const f of walk('tests').filter((f) => /\.spec\.[tj]s$/.test(f))) {
  const n = (fs.readFileSync(f, 'utf8').match(/tag:\s*\[[^\]]*@quarantine/g) ?? []).length;
  if (n) tagged[f.split(path.sep).join('/')] = n;
}

const listed = {};
for (const e of entries) {
  for (const k of ['file', 'title', 'owner', 'issue', 'quarantinedOn', 'slaDays']) {
    if (!e[k]) errors.push(`Entry "${e.title ?? '?'}" is missing "${k}"`);
  }
  if (e.owner && !e.owner.startsWith('@')) errors.push(`"${e.title}": owner must be a @handle or @team`);
  if (e.file && (!fs.existsSync(e.file) || !fs.readFileSync(e.file, 'utf8').includes(e.title ?? '\0'))) {
    errors.push(`"${e.title}" not found in ${e.file} (renamed or deleted? update the registry)`);
  }
  listed[e.file] = (listed[e.file] ?? 0) + 1;

  const due = new Date(e.quarantinedOn);
  due.setDate(due.getDate() + Number(e.slaDays || 0));
  const daysOver = Math.floor((Date.now() - due.getTime()) / 86400000);
  if (daysOver > 0) {
    (strict ? errors : warnings).push(
      `SLA BREACHED by ${daysOver}d: "${e.title}" (owner ${e.owner}, ${e.issue}) - fix, or delete the test`);
  }
}
for (const [f, n] of Object.entries(tagged)) {
  if (listed[f] !== n) errors.push(`${f}: ${n} @quarantine tag(s) but ${listed[f] ?? 0} registry entr(ies)`);
}
for (const f of Object.keys(listed)) if (!tagged[f]) errors.push(`${f}: in registry but no @quarantine tag (fixed? remove the entry)`);

const total = Object.values(tagged).reduce((a, b) => a + b, 0);
const MAX = Number(process.env.MAX_QUARANTINED ?? 10);
if (total > MAX) errors.push(`Quarantine cap exceeded: ${total} > ${MAX}. Fix some before quarantining more.`);

warnings.forEach((w) => console.warn(`WARN  ${w}`));
errors.forEach((e) => console.error(`ERROR ${e}`));
console.log(`Quarantined tests: ${total} (cap ${MAX})`);
if (errors.length) process.exit(1);
console.log('Quarantine registry OK');
