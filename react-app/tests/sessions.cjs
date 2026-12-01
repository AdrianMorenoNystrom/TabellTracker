const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { browser, device } = require('./fixture.cjs');
(async () => {
  const b = await browser();
  try {
    const origin = new URL(process.env.SESSION_TEST_ORIGIN || 'https://session-continuity.invalid')
      .origin;
    const d = await device(b, { origin, timezoneId: 'Europe/Stockholm' }),
      { page, context } = d;
    let framework = 'angular';
    const roots = {
      angular: path.resolve('../dist/tabelltracker/browser'),
      react: path.resolve('dist'),
    };
    for (const root of Object.values(roots))
      assert.ok(
        fs.existsSync(path.join(root, 'index.html')),
        'Build Angular and React before the continuity test',
      );
    await context.route(origin + '/**', async (route) => {
      const root = roots[framework],
        url = new URL(route.request().url());
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, ''),
        resolved = path.resolve(root, relative);
      if (url.pathname.startsWith('/_vercel/'))
        return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
      if (resolved !== root && !resolved.startsWith(root + path.sep)) return route.abort();
      const file =
        fs.existsSync(resolved) && fs.statSync(resolved).isFile()
          ? resolved
          : path.join(root, 'index.html');
      const mime =
        {
          '.html': 'text/html',
          '.js': 'application/javascript',
          '.css': 'text/css',
          '.json': 'application/json',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon',
          '.woff2': 'font/woff2',
        }[path.extname(file)] || 'application/octet-stream';
      await route.fulfill({
        status: 200,
        body: fs.readFileSync(file),
        contentType: mime,
        headers: { 'cache-control': 'no-store' },
      });
    });
    await page.goto(origin + '/kronikor/1');
    await page.getByText('Bakom recapen', { exact: true }).waitFor();
    assert.equal(await page.locator('.avatar,[data-player-avatar]').innerText(), 'A');
    const originalArticleTime = (await page.locator('mat-card-subtitle').innerText()).trim();
    const storageKey = 'sb-stryktipstabellen-tzhfrbqfekqpklcmpmhu.supabase.co-auth';
    const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
    framework = 'react';
    await page.reload();
    await page.getByText('Bakom recapen', { exact: true }).waitFor();
    assert.equal(await page.locator('.avatar,[data-player-avatar]').innerText(), 'A');
    assert.equal(
      (await page.locator('.article-detail-card time').innerText()).trim(),
      originalArticleTime,
      'article dates retain browser-local time across frameworks',
    );
    const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.equal(after.user.id, before.user.id);
    assert.equal(after.access_token, before.access_token);
    assert.equal(after.refresh_token, before.refresh_token);
    assert.ok(
      d.requests.every((request) => request.host === 'tzhfrbqfekqpklcmpmhu.supabase.co'),
      'both production bundles use exactly the production project',
    );
    assert.equal(
      d.requests.filter((r) => r.endpoint === 'signup' || r.endpoint === 'live_redeem_invite')
        .length,
      0,
      'no replacement identity or invite',
    );
    await page.evaluate((key) => {
      const session = JSON.parse(localStorage.getItem(key));
      session.expires_at = Math.floor(Date.now() / 1000) - 600;
      const jwt = session.access_token.split('.');
      jwt[1] = btoa(JSON.stringify({ sub: session.user.id, exp: session.expires_at })).replace(
        /=/g,
        '',
      );
      session.access_token = jwt.join('.');
      localStorage.setItem(key, JSON.stringify(session));
    }, storageKey);
    await page.reload();
    await page.getByText('Bakom recapen', { exact: true }).waitFor();
    assert.equal(await page.locator('.avatar,[data-player-avatar]').innerText(), 'A');
    assert.ok(
      d.requests.some((r) => r.endpoint === 'token'),
      'expired persisted token is refreshed through the original SDK',
    );
    assert.equal(
      await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).user.id, storageKey),
      before.user.id,
    );
    d.assertClean();
    await context.close();
    console.log(
      JSON.stringify({
        test: 'production bundles, same-origin Angular→React session continuity and expired-token refresh',
        origin,
        mocked: true,
        productionNetworkRequests: 0,
        replacementIdentities: 0,
      }),
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
