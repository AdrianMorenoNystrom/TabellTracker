const { spawnSync } = require('node:child_process');
process.env.CHROME_BIN ||= require('playwright').chromium.executablePath();
process.env.COUPON_TEST_URL ||= 'http://127.0.0.1:5173/';
for (const test of [
  'protected-sources',
  'coupon-layout',
  'coupon-preview',
  'match-analysis',
  'ux-review',
  'data-experience',
  'league-battle',
  'round-recap',
  'history',
  'access',
  'concurrency',
  'sessions',
]) {
  const result = spawnSync(process.execPath, [`tests/${test}.cjs`], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
