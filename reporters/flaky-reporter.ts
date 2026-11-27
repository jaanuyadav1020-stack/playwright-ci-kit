import fs from 'node:fs';
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

type FlakyRecord = {
  id: string;
  title: string;
  file: string;
  project: string;
  attempts: number;
  firstError: string;
  tags: string[];
  quarantined: boolean;
};

const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

/**
 * A test is "flaky" when its final attempt passed but an earlier attempt failed.
 * We write them to JSON (machine-readable) and the GitHub job summary (human-readable)
 * so retries can never silently turn red into green.
 */
export default class FlakyReporter implements Reporter {
  private flaky = new Map<string, FlakyRecord>();
  private outputDir: string;

  constructor(options: { outputDir?: string } = {}) {
    this.outputDir = options.outputDir ?? 'flaky-results';
  }

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status !== 'passed' || result.retry === 0) return;
    if (test.outcome() !== 'flaky') return;
    const firstFail = test.results.find((r) => r.status === 'failed' || r.status === 'timedOut');
    this.flaky.set(test.id, {
      id: test.id,
      title: test.titlePath().slice(2).join(' › '),
      file: path.relative(process.cwd(), test.location.file).split(path.sep).join('/'),
      project: test.parent.project()?.name ?? 'unknown',
      attempts: test.results.length,
      firstError: stripAnsi(firstFail?.error?.message ?? 'n/a').split('\n')[0].slice(0, 300),
      tags: test.tags,
      quarantined: test.tags.includes('@quarantine'),
    });
  }

  onEnd(_result: FullResult) {
    const records = [...this.flaky.values()];
    fs.mkdirSync(this.outputDir, { recursive: true });
    const id = process.env.FLAKY_SHARD_ID ?? 'run';
    fs.writeFileSync(
      path.join(this.outputDir, `flaky-${id}.json`),
      JSON.stringify({ commit: process.env.GITHUB_SHA ?? 'local', flaky: records }, null, 2),
    );
    if (records.length) {
      console.log(`\n⚠️  ${records.length} FLAKY test(s) (failed, then passed on retry):`);
      for (const r of records) console.log(`   - [${r.project}] ${r.file} › ${r.title}`);
    }
  }
}
