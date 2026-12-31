// Runs every browser test against the built site: pnpm build && pnpm test
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const site = here('../dist/client/app');
if (!existsSync(site)) {
  console.error('Build the site first: pnpm build');
  process.exit(1);
}

// Chrome or Brave if it is installed, or whatever CHROME points to.
const chrome = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((path) => path && existsSync(path));
if (!chrome) {
  console.error('No Chrome found. Set CHROME to its path.');
  process.exit(1);
}

let passed = 0;
const failed = [];
for (const file of readdirSync(here('browser')).sort()) {
  const run = spawnSync(process.execPath, [here(`browser/${file}`), site, chrome], {
    encoding: 'utf8',
    timeout: 300_000,
    killSignal: 'SIGKILL',
  });
  const lines = run.stdout.split('\n');
  const good = lines.filter((line) => line.startsWith('PASS')).length;
  const bad = lines.filter((line) => line.startsWith('FAIL'));
  passed += good;
  if (bad.length || run.status !== 0) {
    failed.push(file, ...bad);
    if (!bad.length) failed.push(run.stderr.trim().split('\n').slice(0, 8).join('\n'));
  }
  console.log(
    `${bad.length || run.status !== 0 ? 'FAIL' : 'ok  '} ${file.padEnd(12)} ${good} checks passed`,
  );
}
console.log(`\n${passed} checks passed`);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
