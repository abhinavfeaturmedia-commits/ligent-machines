import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const testsDir = join(process.cwd(), 'tests');
const outDir = join(process.cwd(), '.tmp', 'test-dist');
if (existsSync(outDir)) {
  rmSync(outDir, { recursive: true, force: true });
}
mkdirSync(outDir, { recursive: true });

const testSources = readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.ts'))
  .map((f) => join(testsDir, f));

if (testSources.length === 0) {
  console.error('No test files found in tests/');
  process.exit(1);
}

await build({
  entryPoints: testSources,
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  packages: 'external',
  outExtension: { '.js': '.cjs' },
  sourcemap: 'inline',
  logLevel: 'warning',
});

const builtTests = readdirSync(outDir)
  .filter((f) => f.endsWith('.test.cjs'))
  .map((f) => join(outDir, f));

const testRes = spawnSync(process.execPath, ['--test', ...builtTests], {
  stdio: 'inherit',
});

process.exit(testRes.status ?? 1);
